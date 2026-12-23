import 'server-only';
import { and, desc, eq, ilike, lt, ne, or, type SQL, sql } from 'drizzle-orm';
import type { OnuListFilters } from '@/lib/filters';
import { db } from '@/server/db';
import { olt, onu, onuLog, ponPort } from '@/server/db/schema';
import { likeTerm, offsetOf, orderBy } from './shared';

export function onuWhere(f: OnuListFilters) {
   const where: (SQL | undefined)[] = [
      f.oltId ? eq(onu.oltId, f.oltId) : undefined,
      f.ponPortId ? eq(onu.ponPortId, f.ponPortId) : undefined,
      f.status ? eq(onu.status, f.status) : f.down ? ne(onu.status, 'online') : undefined,
      f.zone ? eq(onu.zone, f.zone) : undefined,
      f.vendor ? eq(onu.vendor, f.vendor) : undefined,
      f.type ? eq(onu.type, f.type) : undefined,
      f.search
         ? or(
              ilike(onu.customerId, likeTerm(f.search)),
              ilike(onu.customerName, likeTerm(f.search)),
              ilike(onu.mac, likeTerm(f.search)),
              ilike(olt.name, likeTerm(f.search)),
              ilike(olt.ip, likeTerm(f.search)),
           )
         : undefined,
   ];
   return and(...where);
}

/**
 * ONU list (Customer Status, OLT → ONU list, PON details). Always paginated on the database:
 * the table holds every customer in the network.
 */
export async function listOnus(f: OnuListFilters, paging: { limit: number; offset: number } | null = null) {
   const sortColumn = {
      zone: onu.zone,
      olt: olt.name,
      portNo: ponPort.portNo,
      onuNo: onu.onuNo,
      customerId: onu.customerId,
      status: onu.status,
      rxPower: onu.rxPower,
      txPower: onu.txPower,
      temperature: onu.temperature,
      changed: onu.statusChangedAt,
   }[f.sort];

   const base = db
      .select({
         id: onu.id,
         oltId: onu.oltId,
         oltName: olt.name,
         oltIp: olt.ip,
         model: olt.model,
         zone: onu.zone,
         vendor: onu.vendor,
         type: onu.type,
         portNo: ponPort.portNo,
         onuNo: onu.onuNo,
         mac: onu.mac,
         customerId: onu.customerId,
         customerName: onu.customerName,
         status: onu.status,
         temperature: onu.temperature,
         voltage: onu.voltage,
         biasCurrent: onu.biasCurrent,
         txPower: onu.txPower,
         rxPower: onu.rxPower,
         statusChangedAt: onu.statusChangedAt,
      })
      .from(onu)
      .innerJoin(olt, eq(olt.id, onu.oltId))
      .innerJoin(ponPort, eq(ponPort.id, onu.ponPortId))
      .where(onuWhere(f))
      .orderBy(orderBy(sortColumn, f.sortDir), olt.name, ponPort.portNo, onu.onuNo);

   if (paging) return { rows: await base.limit(paging.limit).offset(paging.offset), total: 0 };

   const [rows, [counted]] = await Promise.all([
      base.limit(f.pageSize).offset(offsetOf(f)),
      db
         .select({ total: sql<number>`count(*)::int` })
         .from(onu)
         .innerJoin(olt, eq(olt.id, onu.oltId))
         .where(onuWhere(f)),
   ]);
   return { rows, total: counted?.total ?? 0 };
}

export async function getOnu(oltId: number, portNo: number, onuNo: number) {
   const [row] = await db
      .select({
         onu,
         port: { id: ponPort.id, portNo: ponPort.portNo, status: ponPort.status },
         olt: { id: olt.id, name: olt.name, ip: olt.ip, model: olt.model, status: olt.status },
      })
      .from(onu)
      .innerJoin(ponPort, eq(ponPort.id, onu.ponPortId))
      .innerJoin(olt, eq(olt.id, onu.oltId))
      .where(and(eq(onu.oltId, oltId), eq(ponPort.portNo, portNo), eq(onu.onuNo, onuNo)))
      .limit(1);
   return row ? { ...row.onu, port: row.port, olt: row.olt } : null;
}

/**
 * One page of an ONU's log, newest first. Keyset pagination (`id < cursor`) on the
 * (onu_id, id desc) index: constant time however long the history grows (no OFFSET, no COUNT).
 */
export async function onuLogPage(onuId: number, cursor: number | null, limit: number) {
   const rows = await db
      .select({ id: onuLog.id, event: onuLog.event, message: onuLog.message, loggedAt: onuLog.loggedAt })
      .from(onuLog)
      .where(and(eq(onuLog.onuId, onuId), cursor ? lt(onuLog.id, cursor) : undefined))
      .orderBy(desc(onuLog.id))
      .limit(limit + 1);
   const hasMore = rows.length > limit;
   const items = hasMore ? rows.slice(0, limit) : rows;
   return { items, nextCursor: hasMore ? items.at(-1)!.id : null };
}

/** ONUs that aren't online, grouped by division. */
export async function onuDownByZone() {
   return db
      .select({ zone: onu.zone, count: sql<number>`count(*)::int` })
      .from(onu)
      .where(ne(onu.status, 'online'))
      .groupBy(onu.zone)
      .orderBy(onu.zone);
}

/** ONUs that aren't online, grouped by vendor and ONU type (e.g. "CDATA EPON"). */
export async function onuDownByVendor() {
   return db
      .select({ vendor: onu.vendor, type: onu.type, count: sql<number>`count(*)::int` })
      .from(onu)
      .where(ne(onu.status, 'online'))
      .groupBy(onu.vendor, onu.type)
      .orderBy(onu.vendor, onu.type);
}
