import 'server-only';
import { and, isNotNull, lt, sql } from 'drizzle-orm';
import { db } from '@/server/db';
import { alarm, oltMetric, onuLog } from '@/server/db/schema';
import { pruneFeed } from '@/server/live/feed';

/**
 * How much history is kept. History tables grow every few seconds, so old rows are deleted in
 * bounded batches (never one huge DELETE that locks the table).
 */
export const RETENTION = {
   onuLogDays: 7,
   clearedAlarmDays: 7,
   metricHours: 48,
} as const;
const BATCH = 20_000;

async function deleteOlderThan(
   table: typeof onuLog | typeof oltMetric | typeof alarm,
   where: ReturnType<typeof and>,
) {
   // Postgres has no DELETE … LIMIT: delete by id from a limited sub-select.
   const result = await db.execute(
      sql`delete from ${table} where id in (select id from ${table} where ${where} limit ${BATCH})`,
   );
   return (result as { rowCount?: number; affectedRows?: number }).rowCount ?? 0;
}

export async function pruneHistory(now = new Date()) {
   const day = 24 * 3_600_000;
   await deleteOlderThan(
      onuLog,
      and(lt(onuLog.loggedAt, new Date(now.getTime() - RETENTION.onuLogDays * day))),
   );
   await deleteOlderThan(
      alarm,
      and(
         isNotNull(alarm.clearedAt),
         lt(alarm.clearedAt, new Date(now.getTime() - RETENTION.clearedAlarmDays * day)),
      ),
   );
   await deleteOlderThan(
      oltMetric,
      and(lt(oltMetric.recordedAt, new Date(now.getTime() - RETENTION.metricHours * 3_600_000))),
   );
   await pruneFeed();
}
