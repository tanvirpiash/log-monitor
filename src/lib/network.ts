import { formatDistanceToNowStrict } from 'date-fns';

/** Device URLs (one place, so links never drift apart like the old app's did). */
export const urls = {
   olt: (oltId: number) => `/devices/${oltId}`,
   oltPorts: (oltId: number) => `/devices/${oltId}/ports`,
   oltOnus: (oltId: number) => `/devices/${oltId}/onus`,
   port: (oltId: number, portNo: number) => `/devices/${oltId}/ports/${portNo}`,
   onu: (oltId: number, portNo: number, onuNo: number) => `/devices/${oltId}/ports/${portNo}/onus/${onuNo}`,
};

export const dbm = (n: number) => `${n.toFixed(2)} dBm`;
export const celsius = (n: number) => `${n.toFixed(1)} °C`;
export const volts = (n: number) => `${n.toFixed(2)} V`;
export const milliamps = (n: number) => `${n.toFixed(2)} mA`;
export const percent = (n: number) => `${Math.round(n)}%`;

/** "5 minutes" since a date (for "down for …" / alarm age). */
export const since = (date: Date) =>
   Date.now() - date.getTime() < 45_000 ? 'a few seconds' : formatDistanceToNowStrict(date);

export const dateTime = (date: Date) =>
   date.toLocaleString('en-GB', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
   });
