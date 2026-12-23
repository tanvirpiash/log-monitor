import 'server-only';
import { and, eq, gte, ilike, isNull, or, type SQL, sql } from 'drizzle-orm';
import type { OltListFilters } from '@/lib/filters';
import { db } from '@/server/db';
import { alarm, olt, oltMetric, ponPort } from '@/server/db/schema';
import { countAll, countWhere, likeTerm, offsetOf, orderBy } from './shared';

/** Ports per OLT (and how many are down). */
const portAgg = () =>
   db
      .select({
         oltId: ponPort.oltId,
         ponCount: sql<number>`count(*)::int`.as('pon_count'),
         ponDown: sql<number>`(count(*) filter (where ${ponPort.status} = 'down'))::int`.as('pon_down'),
      })
      .from(ponPort)
      .groupBy(ponPort.oltId)
      .as('p');

/** Active alarms per OLT (its own + its ports' + its ONUs'). */
const issueAgg = () =>
   db
      .select({ oltId: alarm.oltId, issues: sql<number>`count(*)::int`.as('issues') })
      .from(alarm)
      .where(isNull(alarm.clearedAt))
      .groupBy(alarm.oltId)
      .as('a');

export async function listOlts(f: OltListFilters, paging: { limit: number; offset: number } | null = null) {
   const p = portAgg();
   const a = issueAgg();
   const where: (SQL | undefined)[] = [
      f.status ? eq(olt.status, f.status) : undefined,
      f.zone ? eq(olt.zone, f.zone) : undefined,
      f.vendor ? eq(olt.vendor, f.vendor) : undefined,
      f.search
         ? or(
              ilike(olt.name, likeTerm(f.search)),
              ilike(olt.ip, likeTerm(f.search)),
              ilike(olt.model, likeTerm(f.search)),
           )
         : undefined,
   ];
   const sortColumn = {
      name: olt.name,
      zone: olt.zone,
      vendor: olt.vendor,
      ip: olt.ip,
      status: olt.status,
      ponCount: sql`coalesce(${p.ponCount}, 0)`,
      ponDown: sql`coalesce(${p.ponDown}, 0)`,
      issues: sql`coalesce(${a.issues}, 0)`,
   }[f.sort];

   const base = db
      .select({
         id: olt.id,
         name: olt.name,
         zone: olt.zone,
         vendor: olt.vendor,
         model: olt.model,
         ip: olt.ip,
         status: olt.status,
         statusChangedAt: olt.statusChangedAt,
         ponCount: sql<number>`coalesce(${p.ponCount}, 0)`,
         ponDown: sql<number>`coalesce(${p.ponDown}, 0)`,
         issues: sql<number>`coalesce(${a.issues}, 0)`,
         total: sql<number>`(count(*) over ())::int`,
      })
      .from(olt)
      .leftJoin(p, eq(p.oltId, olt.id))
      .leftJoin(a, eq(a.oltId, olt.id))
      .where(and(...where))
      .orderBy(orderBy(sortColumn, f.sortDir), olt.id);

   const rows = await (paging
      ? base.limit(paging.limit).offset(paging.offset)
      : base.limit(f.pageSize).offset(offsetOf(f)));
   return { rows: rows.map(({ total, ...row }) => row), total: rows[0]?.total ?? 0 };
}

export async function oltStatusCounts() {
   const [row] = await db
      .select({
         total: countAll,
         online: countWhere(sql`${olt.status} = 'online'`),
         offline: countWhere(sql`${olt.status} = 'offline'`),
      })
      .from(olt);
   return row ?? { total: 0, online: 0, offline: 0 };
}

export async function getOlt(id: number) {
   const [row] = await db.select().from(olt).where(eq(olt.id, id)).limit(1);
   if (!row) return null;
   const [ports] = await db
      .select({
         total: countAll,
         active: countWhere(sql`${ponPort.status} = 'up'`),
         inactive: countWhere(sql`${ponPort.status} = 'down'`),
         unused: countWhere(sql`${ponPort.status} = 'not_used'`),
      })
      .from(ponPort)
      .where(eq(ponPort.oltId, id));
   return { ...row, ports: ports ?? { total: 0, active: 0, inactive: 0, unused: 0 } };
}

/** Chart windows and the bucket size used for each, so a chart never draws more than ~150 points. */
export const METRIC_WINDOWS = {
   '1h': [1, '1 minute'],
   '6h': [6, '5 minutes'],
   '24h': [24, '10 minutes'],
   '48h': [48, '20 minutes'],
} as const;
export type MetricWindow = keyof typeof METRIC_WINDOWS;
const BUCKET_MS: Record<MetricWindow, number> = {
   '1h': 60_000,
   '6h': 300_000,
   '24h': 600_000,
   '48h': 1_200_000,
};

/** One chart point; readings are null in the gap of an outage. */
export type MetricPoint = {
   at: Date;
   temperature: number | null;
   cpuLoad: number | null;
   memoryLoad: number | null;
};

export async function oltMetrics(oltId: number, window: MetricWindow) {
   const [hours, bucket] = METRIC_WINDOWS[window];
   const since = new Date(Date.now() - hours * 3_600_000);
   // Averaged into time buckets on the database: the history can hold thousands of samples per OLT.
   const at = sql<Date>`date_bin(${sql.raw(`'${bucket}'::interval`)}, ${oltMetric.recordedAt}, timestamptz '2000-01-01')`;
   const rows = await db
      .select({
         at,
         temperature: sql<number>`round(avg(${oltMetric.temperature})::numeric, 1)::float`,
         cpuLoad: sql<number>`round(avg(${oltMetric.cpuLoad})::numeric, 1)::float`,
         memoryLoad: sql<number>`round(avg(${oltMetric.memoryLoad})::numeric, 1)::float`,
      })
      .from(oltMetric)
      .where(and(eq(oltMetric.oltId, oltId), gte(oltMetric.recordedAt, since)))
      .groupBy(at)
      .orderBy(at);
   // Raw SQL expressions come back as strings: charts need real dates for the time axis.
   const points = rows.map((r) => ({ ...r, at: new Date(r.at) }));

   // An OLT records nothing while it is unreachable. Where buckets are missing, add one null point
   // so the chart line breaks for the outage instead of drawing a straight line across it.
   const bucketMs = BUCKET_MS[window];
   const series: MetricPoint[] = [];
   for (const [i, point] of points.entries()) {
      const prev = points[i - 1];
      if (prev && point.at.getTime() - prev.at.getTime() > 2 * bucketMs) {
         series.push({
            at: new Date(prev.at.getTime() + bucketMs),
            temperature: null,
            cpuLoad: null,
            memoryLoad: null,
         });
      }
      series.push(point);
   }
   return series;
}
