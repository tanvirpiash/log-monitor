import 'server-only';
import { and, eq, inArray, lt, ne, sql } from 'drizzle-orm';
import { db } from '@/server/db';
import type { Db } from '@/server/db';
import { olt, oltMetric, onu, onuLog, ponPort, simulatorState } from '@/server/db/schema';
import { publish } from '@/server/live/feed';
import type { LiveTopic } from '@/server/live/topics';
import { syncAlarms, type AlarmTarget } from './alarms';
import { onuLogMessage } from './network';
import { clamp, createRandom, type Random, round } from './random';
import { oltAlarms, onuAlarms, ponAlarms } from './thresholds';
import { pruneHistory } from './retention';

/** How often the network changes while someone is watching. */
export const TICK_SECONDS = 5;
const METRIC_SECONDS = 60;
const PRUNE_SECONDS = 10 * 60;

type Tx = Parameters<Parameters<Db['transaction']>[0]>[0];
type OnuStatus = (typeof onu.$inferSelect)['status'];

/**
 * Runs one simulator tick if one is due. Called from the live-update stream, so the network only
 * changes while someone has the app open (an idle demo costs nothing). The conditional UPDATE is
 * the lock: when several streams ask at once, exactly one wins and runs the tick.
 */
export async function maybeTick(now = new Date()) {
   const [claimed] = await db
      .update(simulatorState)
      .set({ lastTickAt: now })
      .where(
         and(
            eq(simulatorState.id, 1),
            lt(simulatorState.lastTickAt, new Date(now.getTime() - (TICK_SECONDS - 0.5) * 1000)),
         ),
      )
      .returning();
   if (!claimed) return false;

   const takeMetric = now.getTime() - claimed.lastMetricAt.getTime() >= METRIC_SECONDS * 1000;
   const takePrune = now.getTime() - claimed.lastPruneAt.getTime() >= PRUNE_SECONDS * 1000;
   try {
      await db.transaction((tx) => tick(tx, now, takeMetric));
      if (takeMetric || takePrune) {
         await db
            .update(simulatorState)
            .set({
               ...(takeMetric ? { lastMetricAt: now } : {}),
               ...(takePrune ? { lastPruneAt: now } : {}),
            })
            .where(eq(simulatorState.id, 1));
      }
      if (takePrune) await pruneHistory(now);
   } catch (err) {
      console.error('[sim] tick failed', err);
   }
   return true;
}

const snake = (c: string) => c.replace(/[A-Z]/g, (m) => `_${m.toLowerCase()}`);

/** Bulk-updates numeric readings in one statement: `update <table> set … from (values …)`. */
async function updateReadings(tx: Tx, table: 'olt' | 'pon_port' | 'onu', rows: Record<string, number>[]) {
   if (rows.length === 0) return;
   const columns = Object.keys(rows[0]!).filter((c) => c !== 'id');
   const values = sql.join(
      rows.map(
         (row) =>
            sql`(${sql.join([sql`${row.id}::int`, ...columns.map((c) => sql`${row[c]}::real`)], sql`, `)})`,
      ),
      sql`, `,
   );
   const set = sql.join(
      columns.map((c) => sql`${sql.identifier(snake(c))} = v.${sql.identifier(snake(c))}`),
      sql`, `,
   );
   const names = sql.join([sql`id`, ...columns.map((c) => sql.identifier(snake(c)))], sql`, `);
   await tx.execute(
      sql`update ${sql.identifier(table)} t set ${set}, updated_at = now() from (values ${values}) as v(${names}) where t.id = v.id`,
   );
}

async function tick(tx: Tx, now: Date, takeMetric: boolean) {
   const r: Random = createRandom(now.getTime() & 0x7fffffff);
   const topics = new Set<LiveTopic>();
   const touchedOlts = new Set<number>();
   const changedOnus = new Map<number, OnuStatus>();

   // --- OLTs: rare outages, quick recovery; readings drift every tick.
   const olts = await tx.select().from(olt);
   const oltDrift: Record<string, number>[] = [];
   for (const o of olts) {
      const goDown = o.status === 'online' && r.chance(0.0004);
      const comeBack = o.status === 'offline' && r.chance(0.08);
      if (goDown || comeBack) {
         const status = goDown ? 'offline' : 'online';
         await tx.update(olt).set({ status, statusChangedAt: now }).where(eq(olt.id, o.id));
         o.status = status;
         touchedOlts.add(o.id);
         // Customers behind an unreachable OLT lose signal; they come back with it (unless their
         // own PON port is down).
         const affected = await tx
            .select({ id: onu.id })
            .from(onu)
            .innerJoin(ponPort, eq(ponPort.id, onu.ponPortId))
            .where(
               goDown
                  ? and(eq(onu.oltId, o.id), eq(onu.status, 'online'))
                  : and(eq(onu.oltId, o.id), eq(onu.status, 'los'), eq(ponPort.status, 'up')),
            );
         for (const { id } of affected) changedOnus.set(id, goDown ? 'los' : 'online');
      }
      // An unreachable OLT reports nothing: its last readings stay as they were.
      if (o.status === 'offline') continue;
      const next = {
         id: o.id,
         temperature: round(
            clamp(o.temperature + r.between(-0.8, 0.8) + (o.temperature > 62 ? -0.6 : 0), 30, 76),
            1,
         ),
         cpuLoad: round(clamp(o.cpuLoad + r.between(-6, 6) + (o.cpuLoad > 85 ? -4 : 0), 5, 98), 1),
         memoryLoad: round(clamp(o.memoryLoad + r.between(-1.5, 1.5), 20, 94), 1),
      };
      Object.assign(o, next);
      oltDrift.push(next);
   }
   await updateReadings(tx, 'olt', oltDrift);
   topics.add('olt');

   // Samples only from OLTs that answered: an outage shows up as a gap in the charts.
   const reachable = olts.filter((o) => o.status === 'online');
   if (takeMetric && reachable.length > 0) {
      await tx.insert(oltMetric).values(
         reachable.map((o) => ({
            oltId: o.id,
            temperature: o.temperature,
            cpuLoad: o.cpuLoad,
            memoryLoad: o.memoryLoad,
            recordedAt: now,
         })),
      );
      topics.add('metric');
   }

   // --- PON ports: occasional port outage (every customer on it loses signal), then recovery.
   // Ports on an unreachable OLT can't be read or change state until it comes back.
   const offlineOlts = new Set(olts.filter((o) => o.status === 'offline').map((o) => o.id));
   const portEvents = (await tx.select().from(ponPort).where(ne(ponPort.status, 'not_used'))).filter(
      (p) => !offlineOlts.has(p.oltId),
   );
   const touchedPorts = new Map<number, typeof ponPort.$inferSelect>();
   for (const p of portEvents) {
      const goDown = p.status === 'up' && r.chance(0.00015);
      const comeBack = p.status === 'down' && r.chance(0.1);
      if (!goDown && !comeBack) continue;
      const status = goDown ? 'down' : 'up';
      await tx.update(ponPort).set({ status, statusChangedAt: now }).where(eq(ponPort.id, p.id));
      p.status = status;
      touchedPorts.set(p.id, p);
      touchedOlts.add(p.oltId);
      const affected = await tx
         .select({ id: onu.id })
         .from(onu)
         .where(and(eq(onu.ponPortId, p.id), eq(onu.status, goDown ? 'online' : 'los')));
      for (const { id } of affected) changedOnus.set(id, goDown ? 'los' : 'online');
   }
   // A handful of ports drift each tick (temperature / voltage / power).
   const driftPorts = portEvents.filter((p) => p.status === 'up' && r.chance(0.06));
   await updateReadings(
      tx,
      'pon_port',
      driftPorts.map((p) => {
         const next = {
            id: p.id,
            temperature: round(
               clamp(p.temperature + r.between(-2, 2) + (p.temperature > 70 ? -1.5 : 0), 30, 80),
               1,
            ),
            voltage: round(clamp(p.voltage + r.between(-0.04, 0.04), 3.1, 3.66), 2),
            txPower: round(clamp(p.txPower + r.between(-0.3, 0.3), 1.2, 6), 2),
         };
         Object.assign(p, next);
         touchedPorts.set(p.id, p);
         touchedOlts.add(p.oltId);
         return next;
      }),
   );

   // --- ONUs: individual customers drop and recover.
   const onlineCount = await tx.$count(onu, eq(onu.status, 'online'));
   const drops = await tx
      .select({ id: onu.id })
      .from(onu)
      .where(eq(onu.status, 'online'))
      .orderBy(sql`random()`)
      .limit(Math.max(1, Math.round(onlineCount * 0.0005 * r.between(0.3, 1.7))));
   for (const { id } of drops) {
      changedOnus.set(id, r.pick(['los', 'power_off', 'power_off', 'offline'] as const));
   }
   // Recoveries: only ONUs whose port and OLT are up can come back.
   const recoverable = await tx
      .select({ id: onu.id })
      .from(onu)
      .innerJoin(ponPort, eq(ponPort.id, onu.ponPortId))
      .innerJoin(olt, eq(olt.id, onu.oltId))
      .where(and(ne(onu.status, 'online'), eq(ponPort.status, 'up'), eq(olt.status, 'online')))
      .orderBy(sql`random()`)
      .limit(40);
   for (const { id } of recoverable)
      if (!changedOnus.has(id) && r.chance(0.12)) changedOnus.set(id, 'online');

   const byStatus = new Map<OnuStatus, number[]>();
   for (const [id, status] of changedOnus) byStatus.set(status, [...(byStatus.get(status) ?? []), id]);
   for (const [status, ids] of byStatus) {
      for (let i = 0; i < ids.length; i += 2000) {
         await tx
            .update(onu)
            .set({ status, statusChangedAt: now })
            .where(inArray(onu.id, ids.slice(i, i + 2000)));
      }
   }
   if (changedOnus.size > 0) {
      const logs = [...changedOnus].map(([onuId, status]) => ({
         onuId,
         event: status,
         message: onuLogMessage[status],
         loggedAt: now,
      }));
      for (let i = 0; i < logs.length; i += 2000) await tx.insert(onuLog).values(logs.slice(i, i + 2000));
      topics.add('onu').add('log');
   }

   // Signal / temperature drift on a sample of online ONUs (sometimes into alarm territory).
   const driftOnus = await tx
      .select()
      .from(onu)
      .where(eq(onu.status, 'online'))
      .orderBy(sql`random()`)
      .limit(60);
   await updateReadings(
      tx,
      'onu',
      driftOnus.map((u) => {
         const sag = r.chance(0.05) ? -r.between(2, 6) : 0;
         const pull = u.rxPower < -28 ? r.between(0, 1.5) : 0;
         const next = {
            id: u.id,
            rxPower: round(clamp(u.rxPower + r.between(-0.6, 0.6) + sag + pull, -33, -12), 2),
            txPower: round(clamp(u.txPower + r.between(-0.2, 0.2), 0, 5.6), 2),
            temperature: round(
               clamp(u.temperature + r.between(-1.2, 1.2) + (u.temperature > 68 ? -1 : 0), 25, 78),
               1,
            ),
         };
         Object.assign(u, next);
         return next;
      }),
   );

   // --- Alarms for everything that changed.
   const onuIds = [...new Set([...changedOnus.keys(), ...driftOnus.map((u) => u.id)])];
   const onuRows = onuIds.length
      ? (
           await Promise.all(
              Array.from({ length: Math.ceil(onuIds.length / 2000) }, (_, i) =>
                 tx
                    .select()
                    .from(onu)
                    .where(inArray(onu.id, onuIds.slice(i * 2000, (i + 1) * 2000))),
              ),
           )
        ).flat()
      : [];
   const oltById = new Map(olts.map((o) => [o.id, o]));
   const targets: AlarmTarget[] = [
      ...olts.map((o) => ({
         deviceType: 'olt' as const,
         oltId: o.id,
         ponPortId: null,
         onuId: null,
         zone: o.zone,
         vendor: o.vendor,
         specs: oltAlarms(o),
      })),
      ...[...touchedPorts.values()].map((p) => ({
         deviceType: 'pon' as const,
         oltId: p.oltId,
         ponPortId: p.id,
         onuId: null,
         zone: oltById.get(p.oltId)!.zone,
         vendor: oltById.get(p.oltId)!.vendor,
         specs: ponAlarms(p),
      })),
      ...onuRows.map((u) => ({
         deviceType: 'onu' as const,
         oltId: u.oltId,
         ponPortId: u.ponPortId,
         onuId: u.id,
         zone: u.zone,
         vendor: u.vendor,
         specs: onuAlarms(u),
      })),
   ];
   const alarmChanges = await syncAlarms(tx, targets, now);
   if (alarmChanges > 0) topics.add('alarm');
   if (touchedPorts.size > 0) topics.add('pon');
   if (driftOnus.length > 0) topics.add('onu');
   for (const u of onuRows) touchedOlts.add(u.oltId);

   await publish(tx, topics, touchedOlts);
}
