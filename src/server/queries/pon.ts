import 'server-only';
import { and, eq, ilike, or, type SQL, sql } from 'drizzle-orm';
import type { PonListFilters } from '@/lib/filters';
import { db } from '@/server/db';
import { olt, onu, ponPort } from '@/server/db/schema';
import { likeTerm, offsetOf, orderBy } from './shared';

/** ONU counts per port. */
const onuAgg = () =>
   db
      .select({
         ponPortId: onu.ponPortId,
         onuCount: sql<number>`count(*)::int`.as('onu_count'),
         onuDown: sql<number>`(count(*) filter (where ${onu.status} <> 'online'))::int`.as('onu_down'),
      })
      .from(onu)
      .groupBy(onu.ponPortId)
      .as('u');

export async function listPorts(f: PonListFilters, paging: { limit: number; offset: number } | null = null) {
   const u = onuAgg();
   const where: (SQL | undefined)[] = [
      f.oltId ? eq(ponPort.oltId, f.oltId) : undefined,
      f.status ? eq(ponPort.status, f.status) : undefined,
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
      zone: olt.zone,
      olt: olt.name,
      portNo: ponPort.portNo,
      vendor: olt.vendor,
      temperature: ponPort.temperature,
      txPower: ponPort.txPower,
      status: ponPort.status,
      onuDown: sql`coalesce(${u.onuDown}, 0)`,
   }[f.sort];

   const base = db
      .select({
         id: ponPort.id,
         oltId: olt.id,
         oltName: olt.name,
         oltIp: olt.ip,
         zone: olt.zone,
         vendor: olt.vendor,
         model: olt.model,
         portNo: ponPort.portNo,
         status: ponPort.status,
         temperature: ponPort.temperature,
         txPower: ponPort.txPower,
         biasCurrent: ponPort.biasCurrent,
         voltage: ponPort.voltage,
         statusChangedAt: ponPort.statusChangedAt,
         onuCount: sql<number>`coalesce(${u.onuCount}, 0)`,
         onuDown: sql<number>`coalesce(${u.onuDown}, 0)`,
         total: sql<number>`(count(*) over ())::int`,
      })
      .from(ponPort)
      .innerJoin(olt, eq(olt.id, ponPort.oltId))
      .leftJoin(u, eq(u.ponPortId, ponPort.id))
      .where(and(...where))
      .orderBy(orderBy(sortColumn, f.sortDir), olt.name, ponPort.portNo);

   const rows = await (paging
      ? base.limit(paging.limit).offset(paging.offset)
      : base.limit(f.pageSize).offset(offsetOf(f)));
   return { rows: rows.map(({ total, ...row }) => row), total: rows[0]?.total ?? 0 };
}

export async function getPort(oltId: number, portNo: number) {
   const [row] = await db
      .select({
         port: ponPort,
         olt: {
            id: olt.id,
            name: olt.name,
            ip: olt.ip,
            zone: olt.zone,
            vendor: olt.vendor,
            model: olt.model,
            status: olt.status,
         },
      })
      .from(ponPort)
      .innerJoin(olt, eq(olt.id, ponPort.oltId))
      .where(and(eq(ponPort.oltId, oltId), eq(ponPort.portNo, portNo)))
      .limit(1);
   if (!row) return null;
   const [counts] = await db
      .select({
         total: sql<number>`count(*)::int`,
         online: sql<number>`(count(*) filter (where ${onu.status} = 'online'))::int`,
      })
      .from(onu)
      .where(eq(onu.ponPortId, row.port.id));
   return { ...row.port, olt: row.olt, onus: counts ?? { total: 0, online: 0 } };
}
