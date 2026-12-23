import 'server-only';
import { and, eq, ilike, isNull, ne, or, type SQL, sql } from 'drizzle-orm';
import type { AlarmListFilters } from '@/lib/filters';
import { db } from '@/server/db';
import { alarm, olt, onu, ponPort } from '@/server/db/schema';
import { ALARM_CODES, type AlarmCode } from '@/server/sim/thresholds';
import { countWhere, likeTerm, offsetOf, orderBy } from './shared';

const active = isNull(alarm.clearedAt);
const severityCounts = {
   critical: countWhere(sql`${alarm.severity} = 'critical'`),
   warning: countWhere(sql`${alarm.severity} = 'warning'`),
   minor: countWhere(sql`${alarm.severity} = 'minor'`),
};

/** Active alarms per device type and severity (always returns all three types). */
export async function alarmsByDevice() {
   const rows = await db
      .select({ deviceType: alarm.deviceType, ...severityCounts })
      .from(alarm)
      .where(active)
      .groupBy(alarm.deviceType);
   return (['olt', 'pon', 'onu'] as const).map(
      (deviceType) =>
         rows.find((r) => r.deviceType === deviceType) ?? { deviceType, critical: 0, warning: 0, minor: 0 },
   );
}

/** Active alarms of one device type per division and severity. */
export async function alarmsByZone(deviceType: AlarmListFilters['deviceType']) {
   return db
      .select({ zone: alarm.zone, ...severityCounts })
      .from(alarm)
      .where(and(active, eq(alarm.deviceType, deviceType)))
      .groupBy(alarm.zone)
      .orderBy(alarm.zone);
}

/** Active alarm counts by code (dashboard "PON issue" / "ONU issue" cards). */
export async function alarmCodeCounts() {
   const rows = await db
      .select({ code: alarm.code, count: sql<number>`count(*)::int` })
      .from(alarm)
      .where(active)
      .groupBy(alarm.code);
   const byCode = Object.fromEntries(rows.map((r) => [r.code, r.count])) as Partial<
      Record<AlarmCode, number>
   >;
   return (code: AlarmCode) => byCode[code] ?? 0;
}

/** OLT / PON / ONU down counts. */
export async function downCounts() {
   const [o, p, u] = await Promise.all([
      db.$count(olt, eq(olt.status, 'offline')),
      db.$count(ponPort, eq(ponPort.status, 'down')),
      db.$count(onu, ne(onu.status, 'online')),
   ]);
   return { oltDown: o, ponDown: p, onuDown: u };
}

/** Port issues on one OLT: active PON + ONU alarms grouped by severity and kind, counting ports. */
export async function oltPortIssues(oltId: number) {
   const rows = await db
      .select({
         severity: alarm.severity,
         code: alarm.code,
         ports: sql<number>`count(distinct ${alarm.ponPortId})::int`,
         alarms: sql<number>`count(*)::int`,
      })
      .from(alarm)
      .where(and(active, eq(alarm.oltId, oltId), ne(alarm.deviceType, 'olt')))
      .groupBy(alarm.severity, alarm.code)
      .orderBy(
         sql`array_position(array['critical','warning','minor']::severity[], ${alarm.severity})`,
         alarm.code,
      );
   const items = rows.map((r) => ({
      ...r,
      label: (() => {
         const text: string = ALARM_CODES[r.code as AlarmCode] ?? r.code;
         const device = r.code.startsWith('onu') ? 'ONU' : 'PON';
         return text.startsWith(device) ? text : `${device} ${text}`;
      })(),
   }));
   const total = (s: string) => items.filter((i) => i.severity === s).reduce((n, i) => n + i.alarms, 0);
   return { critical: total('critical'), warning: total('warning'), minor: total('minor'), items };
}

function alarmWhere(f: AlarmListFilters) {
   const where: (SQL | undefined)[] = [
      active,
      eq(alarm.deviceType, f.deviceType),
      f.severity ? eq(alarm.severity, f.severity) : undefined,
      f.zone ? eq(alarm.zone, f.zone) : undefined,
      f.vendor ? eq(alarm.vendor, f.vendor) : undefined,
      f.oltId ? eq(alarm.oltId, f.oltId) : undefined,
      f.search
         ? or(
              ilike(olt.name, likeTerm(f.search)),
              ilike(olt.ip, likeTerm(f.search)),
              ilike(alarm.reason, likeTerm(f.search)),
              ilike(onu.customerId, likeTerm(f.search)),
           )
         : undefined,
   ];
   return and(...where);
}

/** Active alarms of one device type (alarm page tables + export). */
export async function listAlarms(
   f: AlarmListFilters,
   paging: { limit: number; offset: number } | null = null,
) {
   const sortColumn = {
      raisedAt: alarm.raisedAt,
      severity: sql`array_position(array['critical','warning','minor']::severity[], ${alarm.severity})`,
      olt: olt.name,
   }[f.sort];
   // ONU columns are only joined for ONU alarms (search by customer id needs them).
   const base = db
      .select({
         id: alarm.id,
         deviceType: alarm.deviceType,
         severity: alarm.severity,
         code: alarm.code,
         reason: alarm.reason,
         raisedAt: alarm.raisedAt,
         zone: alarm.zone,
         vendor: alarm.vendor,
         oltId: olt.id,
         oltName: olt.name,
         oltIp: olt.ip,
         model: olt.model,
         portNo: ponPort.portNo,
         onuNo: onu.onuNo,
         customerId: onu.customerId,
         customerName: onu.customerName,
      })
      .from(alarm)
      .innerJoin(olt, eq(olt.id, alarm.oltId))
      .leftJoin(ponPort, eq(ponPort.id, alarm.ponPortId))
      .leftJoin(onu, eq(onu.id, alarm.onuId))
      .where(alarmWhere(f))
      .orderBy(orderBy(sortColumn, f.sortDir), sql`${alarm.id} desc`);

   if (paging) return { rows: await base.limit(paging.limit).offset(paging.offset), total: 0 };

   const [rows, [counted]] = await Promise.all([
      base.limit(f.pageSize).offset(offsetOf(f)),
      db
         .select({ total: sql<number>`count(*)::int` })
         .from(alarm)
         .innerJoin(olt, eq(olt.id, alarm.oltId))
         .leftJoin(onu, eq(onu.id, alarm.onuId))
         .where(alarmWhere(f)),
   ]);
   return { rows, total: counted?.total ?? 0 };
}
