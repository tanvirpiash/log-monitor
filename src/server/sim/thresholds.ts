/**
 * Alarm rules: the ONE place that decides which readings raise which alarm.
 *
 * Each rule returns the alarms a device SHOULD have right now. The simulator compares that with
 * the device's active alarms and raises / clears the difference (see alarms.ts), so an alarm is
 * active exactly as long as its condition holds.
 */
import type { olt, onu, ponPort } from '@/server/db/schema';

export type Severity = 'critical' | 'warning' | 'minor';
export type AlarmSpec = { code: AlarmCode; severity: Severity; reason: string };

/** Alarm codes and the label used in counters ("High Temperature", "RxPower", ...). */
export const ALARM_CODES = {
   olt_down: 'OLT Down',
   olt_temp_high: 'High Temperature',
   olt_cpu_high: 'High CPU Load',
   pon_down: 'PON Down',
   pon_temp_high: 'High Temperature',
   pon_voltage_high: 'High Voltage',
   pon_tx_low: 'Low Transmit Power',
   onu_los: 'Loss of Signal',
   onu_power_off: 'Power Off',
   onu_offline: 'Offline',
   onu_rx_low: 'Low Rx Power',
   onu_tx_abnormal: 'Abnormal Tx Power',
   onu_temp_high: 'High Temperature',
} as const;
export type AlarmCode = keyof typeof ALARM_CODES;

/** Thresholds (documented in the README). */
export const LIMITS = {
   olt: { tempWarning: 60, tempCritical: 70, cpuMinor: 80, cpuWarning: 90 },
   pon: { tempWarning: 65, tempCritical: 75, voltageMinor: 3.45, voltageWarning: 3.6, txLow: 2 },
   onu: { rxWarning: -27, rxCritical: -30, txMin: 0.5, txMax: 5, tempWarning: 70 },
} as const;

const f1 = (n: number) => n.toFixed(1);

export function oltAlarms(d: Pick<typeof olt.$inferSelect, 'status' | 'temperature' | 'cpuLoad'>) {
   const out: AlarmSpec[] = [];
   if (d.status === 'offline') {
      // Readings from an unreachable OLT are stale: only the "down" alarm applies.
      return [{ code: 'olt_down', severity: 'critical', reason: 'OLT is unreachable' }] satisfies AlarmSpec[];
   }
   const L = LIMITS.olt;
   if (d.temperature >= L.tempWarning) {
      out.push({
         code: 'olt_temp_high',
         severity: d.temperature >= L.tempCritical ? 'critical' : 'warning',
         reason: `High temperature (${f1(d.temperature)} °C)`,
      });
   }
   if (d.cpuLoad >= L.cpuMinor) {
      out.push({
         code: 'olt_cpu_high',
         severity: d.cpuLoad >= L.cpuWarning ? 'warning' : 'minor',
         reason: `High CPU load (${Math.round(d.cpuLoad)}%)`,
      });
   }
   return out;
}

export function ponAlarms(
   d: Pick<typeof ponPort.$inferSelect, 'status' | 'temperature' | 'voltage' | 'txPower'>,
) {
   if (d.status === 'not_used') return [];
   if (d.status === 'down') {
      return [{ code: 'pon_down', severity: 'critical', reason: 'PON port is down' }] satisfies AlarmSpec[];
   }
   const out: AlarmSpec[] = [];
   const L = LIMITS.pon;
   if (d.temperature >= L.tempWarning) {
      out.push({
         code: 'pon_temp_high',
         severity: d.temperature >= L.tempCritical ? 'critical' : 'warning',
         reason: `High temperature (${f1(d.temperature)} °C)`,
      });
   }
   if (d.voltage >= L.voltageMinor) {
      out.push({
         code: 'pon_voltage_high',
         severity: d.voltage >= L.voltageWarning ? 'warning' : 'minor',
         reason: `High voltage (${d.voltage.toFixed(2)} V)`,
      });
   }
   if (d.txPower < L.txLow) {
      out.push({
         code: 'pon_tx_low',
         severity: 'minor',
         reason: `Low transmit power (${f1(d.txPower)} dBm)`,
      });
   }
   return out;
}

export function onuAlarms(
   d: Pick<typeof onu.$inferSelect, 'status' | 'temperature' | 'rxPower' | 'txPower'>,
): AlarmSpec[] {
   switch (d.status) {
      case 'los':
         return [
            { code: 'onu_los', severity: 'critical', reason: 'Loss of signal (fibre cut or unplugged)' },
         ];
      case 'power_off':
         return [{ code: 'onu_power_off', severity: 'minor', reason: 'Power off (dying gasp received)' }];
      case 'offline':
         return [{ code: 'onu_offline', severity: 'warning', reason: 'ONU deregistered' }];
      case 'online':
         break;
   }
   const out: AlarmSpec[] = [];
   const L = LIMITS.onu;
   if (d.rxPower < L.rxWarning) {
      out.push({
         code: 'onu_rx_low',
         severity: d.rxPower < L.rxCritical ? 'critical' : 'warning',
         reason: `Low Rx power (${f1(d.rxPower)} dBm)`,
      });
   }
   if (d.txPower < L.txMin || d.txPower > L.txMax) {
      out.push({
         code: 'onu_tx_abnormal',
         severity: 'minor',
         reason: `Abnormal Tx power (${f1(d.txPower)} dBm)`,
      });
   }
   if (d.temperature >= L.tempWarning) {
      out.push({
         code: 'onu_temp_high',
         severity: 'warning',
         reason: `High temperature (${f1(d.temperature)} °C)`,
      });
   }
   return out;
}
