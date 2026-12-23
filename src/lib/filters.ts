/**
 * List filters shared by the browser (URL state), the tRPC procedures and the Excel export routes,
 * so an export always contains exactly what the table is showing (all pages, not just one).
 */
import { z } from 'zod';

export const ZONES = ['BARISAL', 'CHITTAGONG', 'DHAKA', 'KHULNA', 'RAJSHAHI', 'RANGPUR', 'SYLHET'] as const;
export const VENDORS = ['VSOL', 'CDATA'] as const;
export const ONU_TYPES = ['GPON', 'EPON'] as const;
export const OLT_STATUSES = ['online', 'offline'] as const;
export const PON_STATUSES = ['up', 'down', 'not_used'] as const;
export const ONU_STATUSES = ['online', 'offline', 'los', 'power_off'] as const;
export const DEVICE_TYPES = ['olt', 'pon', 'onu'] as const;
export const SEVERITIES = ['critical', 'warning', 'minor'] as const;
export const PAGE_SIZES = [10, 20, 50, 100] as const;

/** `?zone=` from the URL: '' / unknown → undefined (= all). */
const optionalEnum = <T extends readonly [string, ...string[]]>(values: T) =>
   z.preprocess(
      (v) => (typeof v === 'string' && (values as readonly string[]).includes(v) ? v : undefined),
      z.enum(values).optional(),
   );

const page = {
   page: z.coerce.number().int().min(1).catch(1).default(1),
   pageSize: z.coerce
      .number()
      .int()
      .refine((n) => (PAGE_SIZES as readonly number[]).includes(n))
      .catch(20)
      .default(20),
   search: z.string().trim().max(100).catch('').default(''),
   sortDir: z.enum(['asc', 'desc']).catch('asc').default('asc'),
};

export const oltListFilters = z.object({
   ...page,
   status: optionalEnum(OLT_STATUSES),
   zone: optionalEnum(ZONES),
   vendor: optionalEnum(VENDORS),
   sort: z
      .enum(['name', 'zone', 'vendor', 'ip', 'status', 'ponCount', 'ponDown', 'issues'])
      .catch('name')
      .default('name'),
});
export type OltListFilters = z.infer<typeof oltListFilters>;

export const ponListFilters = z.object({
   ...page,
   oltId: z.coerce.number().int().positive().optional(),
   status: optionalEnum(PON_STATUSES),
   zone: optionalEnum(ZONES),
   vendor: optionalEnum(VENDORS),
   sort: z
      .enum(['zone', 'olt', 'portNo', 'vendor', 'temperature', 'txPower', 'status', 'onuDown'])
      .catch('olt')
      .default('olt'),
});
export type PonListFilters = z.infer<typeof ponListFilters>;

export const onuListFilters = z.object({
   ...page,
   oltId: z.coerce.number().int().positive().optional(),
   ponPortId: z.coerce.number().int().positive().optional(),
   status: optionalEnum(ONU_STATUSES),
   /** Shortcut for "everything that isn't online" (Customer Status → ONU down). */
   down: z.coerce.boolean().catch(false).default(false),
   zone: optionalEnum(ZONES),
   vendor: optionalEnum(VENDORS),
   type: optionalEnum(ONU_TYPES),
   sort: z
      .enum([
         'zone',
         'olt',
         'portNo',
         'onuNo',
         'customerId',
         'status',
         'rxPower',
         'txPower',
         'temperature',
         'changed',
      ])
      .catch('olt')
      .default('olt'),
});
export type OnuListFilters = z.infer<typeof onuListFilters>;

export const alarmListFilters = z.object({
   ...page,
   deviceType: z.enum(DEVICE_TYPES).catch('olt').default('olt'),
   severity: optionalEnum(SEVERITIES),
   zone: optionalEnum(ZONES),
   vendor: optionalEnum(VENDORS),
   oltId: z.coerce.number().int().positive().optional(),
   sort: z.enum(['raisedAt', 'severity', 'olt']).catch('raisedAt').default('raisedAt'),
   sortDir: z.enum(['asc', 'desc']).catch('desc').default('desc'),
});
export type AlarmListFilters = z.infer<typeof alarmListFilters>;

/** Display labels. */
export const LABELS = {
   oltStatus: { online: 'Up', offline: 'Down' },
   ponStatus: { up: 'Up', down: 'Down', not_used: 'Not used' },
   onuStatus: { online: 'Online', offline: 'Offline', los: 'LOS', power_off: 'Power off' },
   deviceType: { olt: 'OLT', pon: 'PON', onu: 'ONU' },
   severity: { critical: 'Critical', warning: 'Warning', minor: 'Minor' },
} as const;

export const titleCase = (s: string) => s.charAt(0) + s.slice(1).toLowerCase();
