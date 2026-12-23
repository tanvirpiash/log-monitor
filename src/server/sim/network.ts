/**
 * Builds the demo network: OLTs in every division, their PON ports and the customer ONUs, plus a
 * few days of history (metrics, ONU logs) so charts and logs aren't empty on first load.
 * Everything here is synthetic: names, customers, IPs and MAC addresses are generated.
 */
import { sql } from 'drizzle-orm';
import type { Db } from '@/server/db';
import { olt, oltMetric, onu, onuLog, ponPort, simulatorState, ZONES } from '@/server/db/schema';
import { syncAlarms, type AlarmTarget } from './alarms';
import { clamp, createRandom, mac, type Random, round } from './random';
import { oltAlarms, onuAlarms, ponAlarms } from './thresholds';

type Zone = (typeof ZONES)[number];

/** POP areas per division (the OLT count per division follows the list length). */
const AREAS: Record<Zone, string[]> = {
   DHAKA: ['Mirpur', 'Uttara', 'Gulshan', 'Dhanmondi', 'Motijheel', 'Mohammadpur', 'Badda', 'Banasree'],
   CHITTAGONG: ['Agrabad', 'Nasirabad', 'Halishahar', 'Panchlaish', 'Patenga'],
   SYLHET: ['Zindabazar', 'Ambarkhana', 'Upashahar'],
   KHULNA: ['Sonadanga', 'Boyra', 'Daulatpur'],
   RAJSHAHI: ['Shaheb Bazar', 'Uposhohor'],
   BARISAL: ['Nathullabad', 'Rupatali'],
   RANGPUR: ['Jahaj Company', 'Dhap'],
};
const ZONE_CODE: Record<Zone, string> = {
   DHAKA: 'DHK',
   CHITTAGONG: 'CTG',
   SYLHET: 'SYL',
   KHULNA: 'KHL',
   RAJSHAHI: 'RAJ',
   BARISAL: 'BSL',
   RANGPUR: 'RNG',
};
const MODELS = {
   VSOL: ['V1600G1', 'V1600G2', 'V1600D8'],
   CDATA: ['FD1616GS', 'FD1608SN', 'FD1216S'],
} as const;

const FIRST = [
   'Rahim',
   'Karim',
   'Nusrat',
   'Farhana',
   'Tanvir',
   'Sabbir',
   'Mahmud',
   'Sadia',
   'Arif',
   'Nadia',
   'Rafiq',
   'Shirin',
   'Imran',
   'Tasnim',
   'Jamal',
   'Ruma',
   'Habib',
   'Lamia',
   'Fahim',
   'Mitu',
   'Rakib',
   'Sumaiya',
   'Kamal',
   'Anika',
   'Sohel',
   'Priya',
   'Asif',
   'Tania',
   'Mehedi',
   'Rupa',
];
const LAST = [
   'Hossain',
   'Rahman',
   'Ahmed',
   'Islam',
   'Chowdhury',
   'Khan',
   'Uddin',
   'Akter',
   'Sarker',
   'Mia',
   'Begum',
   'Kabir',
   'Hasan',
   'Alam',
   'Siddique',
   'Talukder',
   'Biswas',
   'Saha',
];

/** History seeded behind "now". */
const METRIC_HOURS = 6;
const METRIC_STEP_MIN = 5;
const LOG_DAYS = 3;

export const onuLogMessage = {
   online: 'ONU registered (online)',
   offline: 'ONU deregistered (offline)',
   los: 'Loss of signal (LOS)',
   power_off: 'Dying gasp: ONU powered off',
} as const;

function oltReadings(r: Random) {
   return {
      temperature: round(clamp(r.around(46, 10), 30, 74), 1),
      cpuLoad: round(clamp(r.around(38, 30), 5, 96), 1),
      memoryLoad: round(clamp(r.around(52, 20), 20, 92), 1),
   };
}

export function ponReadings(r: Random) {
   return {
      temperature: round(clamp(r.around(48, 14), 30, 78), 1),
      txPower: round(clamp(r.around(3.4, 1.8), 1.2, 6), 2),
      biasCurrent: round(clamp(r.around(18, 8), 6, 40), 2),
      voltage: round(clamp(r.around(3.3, 0.25), 3.1, 3.65), 2),
   };
}

export function onuReadings(r: Random) {
   return {
      temperature: round(clamp(r.around(45, 18), 25, 78), 1),
      voltage: round(clamp(r.around(3.3, 0.1), 3.1, 3.5), 2),
      biasCurrent: round(clamp(r.around(12, 6), 4, 30), 2),
      txPower: round(clamp(r.around(2.4, 2.2), 0, 5.6), 2),
      rxPower: round(clamp(r.around(-21, 9), -33, -12), 2),
   };
}

export async function seedNetwork(db: Db, now = new Date()) {
   const r = createRandom();

   // 1. OLTs
   const oltRows: (typeof olt.$inferInsert)[] = [];
   let ipBlock = 10;
   for (const zone of ZONES) {
      AREAS[zone].forEach((area, i) => {
         const vendor = r.chance(0.6) ? 'VSOL' : 'CDATA';
         const name = `${ZONE_CODE[zone]}-${area.replaceAll(' ', '')}-OLT-${String(i + 1).padStart(2, '0')}`;
         oltRows.push({
            name,
            sysName: name.toLowerCase(),
            ip: `10.${ipBlock}.${r.int(0, 15) * 16}.${r.int(2, 250)}`,
            mac: mac(r, vendor === 'VSOL' ? 'E0:67:B3' : '98:C7:A4'),
            model: r.pick(MODELS[vendor]),
            vendor,
            zone,
            status: r.chance(0.04) ? 'offline' : 'online',
            ...oltReadings(r),
            statusChangedAt: new Date(now.getTime() - r.int(1, 72) * 3_600_000),
         });
      });
      ipBlock += 1;
   }
   const olts = await db.insert(olt).values(oltRows).returning();

   // 2. PON ports: 16 per OLT; a few are unused, a few are down.
   const portRows: (typeof ponPort.$inferInsert)[] = [];
   for (const o of olts) {
      for (let portNo = 1; portNo <= 16; portNo++) {
         const unused = portNo > 12 && r.chance(0.5);
         portRows.push({
            oltId: o.id,
            portNo,
            status: unused ? 'not_used' : r.chance(0.025) ? 'down' : 'up',
            ...ponReadings(r),
         });
      }
   }
   const ports = await db.insert(ponPort).values(portRows).returning();
   const oltById = new Map(olts.map((o) => [o.id, o]));

   // 3. ONUs: 12–48 per used port. GPON on VSOL, mostly EPON on CDATA.
   let customerSeq = 100_000;
   const onuRows: (typeof onu.$inferInsert)[] = [];
   for (const p of ports) {
      if (p.status === 'not_used') continue;
      const o = oltById.get(p.oltId)!;
      const count = r.int(12, 48);
      for (let onuNo = 1; onuNo <= count; onuNo++) {
         let status: (typeof onu.$inferSelect)['status'] = 'online';
         if (o.status === 'offline' || p.status === 'down') status = 'los';
         else if (r.chance(0.035)) status = r.pick(['offline', 'los', 'power_off', 'power_off'] as const);
         onuRows.push({
            oltId: o.id,
            ponPortId: p.id,
            onuNo,
            zone: o.zone,
            vendor: o.vendor,
            type: o.vendor === 'VSOL' || r.chance(0.3) ? 'GPON' : 'EPON',
            mac: mac(r, o.vendor === 'VSOL' ? '3C:F6:52' : '70:A5:6A'),
            customerId: `CUS-${customerSeq++}`,
            customerName: `${r.pick(FIRST)} ${r.pick(LAST)}`,
            status,
            ...onuReadings(r),
            statusChangedAt: new Date(now.getTime() - r.int(5, LOG_DAYS * 24 * 60) * 60_000),
         });
      }
   }
   const onus: (typeof onu.$inferSelect)[] = [];
   for (let i = 0; i < onuRows.length; i += 1000) {
      onus.push(
         ...(await db
            .insert(onu)
            .values(onuRows.slice(i, i + 1000))
            .returning()),
      );
   }

   // 4. History: OLT metrics every 5 minutes for the last 6 hours.
   const metricRows: (typeof oltMetric.$inferInsert)[] = [];
   for (const o of olts) {
      let reading = oltReadings(r);
      for (let m = METRIC_HOURS * 60; m >= 0; m -= METRIC_STEP_MIN) {
         reading = {
            temperature: round(clamp(reading.temperature + r.between(-1.5, 1.5), 30, 74), 1),
            cpuLoad: round(clamp(reading.cpuLoad + r.between(-8, 8), 5, 96), 1),
            memoryLoad: round(clamp(reading.memoryLoad + r.between(-2, 2), 20, 92), 1),
         };
         metricRows.push({ oltId: o.id, ...reading, recordedAt: new Date(now.getTime() - m * 60_000) });
      }
   }
   for (let i = 0; i < metricRows.length; i += 2000) {
      await db.insert(oltMetric).values(metricRows.slice(i, i + 2000));
   }

   // 5. History: a few status changes per ONU over the last 3 days, ending in its current status.
   const logRows: (typeof onuLog.$inferInsert)[] = [];
   for (const u of onus) {
      const events = r.int(0, 3);
      for (let e = 0; e < events; e++) {
         const at = new Date(u.statusChangedAt.getTime() - r.int(30, LOG_DAYS * 24 * 60) * 60_000);
         const down = r.pick(['los', 'power_off', 'offline'] as const);
         logRows.push({ onuId: u.id, event: down, message: onuLogMessage[down], loggedAt: at });
         logRows.push({
            onuId: u.id,
            event: 'online',
            message: onuLogMessage.online,
            loggedAt: new Date(at.getTime() + r.int(2, 240) * 60_000),
         });
      }
      logRows.push({
         onuId: u.id,
         event: u.status,
         message: onuLogMessage[u.status],
         loggedAt: u.statusChangedAt,
      });
   }
   logRows.sort((a, b) => a.loggedAt!.getTime() - b.loggedAt!.getTime());
   for (let i = 0; i < logRows.length; i += 2000) {
      await db.insert(onuLog).values(logRows.slice(i, i + 2000));
   }

   // 6. Alarms that match the current readings.
   const portById = new Map(ports.map((p) => [p.id, p]));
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
      ...ports.map((p) => ({
         deviceType: 'pon' as const,
         oltId: p.oltId,
         ponPortId: p.id,
         onuId: null,
         zone: oltById.get(p.oltId)!.zone,
         vendor: oltById.get(p.oltId)!.vendor,
         specs: ponAlarms(p),
      })),
      ...onus.map((u) => ({
         deviceType: 'onu' as const,
         oltId: u.oltId,
         ponPortId: portById.get(u.ponPortId)!.id,
         onuId: u.id,
         zone: u.zone,
         vendor: u.vendor,
         specs: onuAlarms(u),
      })),
   ];
   await syncAlarms(db, targets, now);
   // Backdate seeded alarms to when the device's status last changed, so ages look realistic.
   await db.execute(
      sql`update alarm a set raised_at = o.status_changed_at from olt o where a.device_type = 'olt' and o.id = a.olt_id`,
   );
   await db.execute(
      sql`update alarm a set raised_at = p.status_changed_at from pon_port p where a.device_type = 'pon' and p.id = a.pon_port_id`,
   );
   await db.execute(
      sql`update alarm a set raised_at = u.status_changed_at from onu u where a.device_type = 'onu' and u.id = a.onu_id`,
   );

   await db
      .insert(simulatorState)
      .values({ id: 1, lastTickAt: now, lastMetricAt: now, lastPruneAt: now })
      .onConflictDoNothing();

   return { olts: olts.length, ports: ports.length, onus: onus.length, logs: logRows.length };
}
