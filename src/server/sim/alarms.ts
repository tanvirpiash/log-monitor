import { and, inArray, isNull, sql } from 'drizzle-orm';
import type { Db } from '@/server/db';
import { alarm } from '@/server/db/schema';
import type { AlarmSpec } from './thresholds';

type Tx = Pick<Db, 'select' | 'insert' | 'update'>;
type DeviceType = (typeof alarm.$inferSelect)['deviceType'];

/** A device and the alarms it should have right now (from thresholds.ts). */
export type AlarmTarget = {
   deviceType: DeviceType;
   oltId: number;
   ponPortId: number | null;
   onuId: number | null;
   zone: (typeof alarm.$inferSelect)['zone'];
   vendor: (typeof alarm.$inferSelect)['vendor'];
   specs: AlarmSpec[];
};

const CHUNK = 2000;
const chunks = <T>(list: T[], size = CHUNK) =>
   Array.from({ length: Math.ceil(list.length / size) }, (_, i) => list.slice(i * size, (i + 1) * size));

const deviceId = (t: {
   deviceType: DeviceType;
   oltId: number;
   ponPortId: number | null;
   onuId: number | null;
}) => (t.deviceType === 'olt' ? t.oltId : t.deviceType === 'pon' ? t.ponPortId! : t.onuId!);

/**
 * Makes the active alarms of `targets` match their specs: raises missing alarms, updates the
 * severity of ones that got better/worse, and clears alarms whose condition no longer holds.
 * Returns how many alarms changed (0 = nothing to publish).
 */
export async function syncAlarms(tx: Tx, targets: AlarmTarget[], now = new Date()) {
   if (targets.length === 0) return 0;
   let changed = 0;

   // Active alarms of every target device, keyed by `type:id:code`.
   const existing = new Map<string, { id: number; severity: string }>();
   for (const type of ['olt', 'pon', 'onu'] as const) {
      const ids = targets.filter((t) => t.deviceType === type).map(deviceId);
      const column = type === 'olt' ? alarm.oltId : type === 'pon' ? alarm.ponPortId : alarm.onuId;
      for (const part of chunks(ids)) {
         const rows = await tx
            .select({
               id: alarm.id,
               oltId: alarm.oltId,
               ponPortId: alarm.ponPortId,
               onuId: alarm.onuId,
               code: alarm.code,
               severity: alarm.severity,
            })
            .from(alarm)
            .where(and(sql`${alarm.deviceType} = ${type}`, inArray(column, part), isNull(alarm.clearedAt)));
         for (const r of rows) {
            existing.set(`${type}:${deviceId({ deviceType: type, ...r })}:${r.code}`, r);
         }
      }
   }

   const toInsert: (typeof alarm.$inferInsert)[] = [];
   const severityChanges: { id: number; severity: AlarmSpec['severity']; reason: string }[] = [];
   for (const t of targets) {
      for (const spec of t.specs) {
         const key = `${t.deviceType}:${deviceId(t)}:${spec.code}`;
         const current = existing.get(key);
         if (!current) {
            toInsert.push({
               deviceType: t.deviceType,
               oltId: t.oltId,
               ponPortId: t.ponPortId,
               onuId: t.onuId,
               zone: t.zone,
               vendor: t.vendor,
               severity: spec.severity,
               code: spec.code,
               reason: spec.reason,
               raisedAt: now,
            });
         } else {
            if (current.severity !== spec.severity) severityChanges.push({ id: current.id, ...spec });
            existing.delete(key);
         }
      }
   }

   for (const part of chunks(toInsert, 1000)) {
      await tx.insert(alarm).values(part);
      changed += part.length;
   }
   for (const c of severityChanges) {
      await tx
         .update(alarm)
         .set({ severity: c.severity, reason: c.reason })
         .where(sql`${alarm.id} = ${c.id}`);
      changed++;
   }
   // Whatever is left in `existing` no longer applies: clear it.
   const toClear = [...existing.values()].map((r) => r.id);
   for (const part of chunks(toClear)) {
      await tx.update(alarm).set({ clearedAt: now }).where(inArray(alarm.id, part));
      changed += part.length;
   }
   return changed;
}
