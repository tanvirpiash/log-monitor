import { sql } from 'drizzle-orm';
import {
   bigint,
   index,
   integer,
   pgEnum,
   pgTable,
   real,
   serial,
   smallint,
   text,
   timestamp,
   uniqueIndex,
} from 'drizzle-orm/pg-core';

/*
 * Network model: OLT (optical line terminal at a POP) → PON ports → ONUs (one per customer).
 *
 * Two kinds of tables:
 * - Current state (olt, pon_port, onu): one row per device, updated in place. Small and bounded.
 * - History (alarm, onu_log, olt_metric, live_event): append-only and grows fast. Every query on
 *   these is paginated / time-windowed and backed by an index, and old rows are pruned
 *   (see server/sim/retention.ts), so the database stays bounded however long the app runs.
 */

// Relative import (not `@/`): drizzle-kit loads this file outside the Next.js alias setup.
import { ONU_TYPES, VENDORS, ZONES } from '../../../lib/filters';

export { ONU_TYPES, VENDORS, ZONES };

export const zoneEnum = pgEnum('zone', ZONES);
export const vendorEnum = pgEnum('vendor', VENDORS);
export const onuTypeEnum = pgEnum('onu_type', ONU_TYPES);
export const oltStatusEnum = pgEnum('olt_status', ['online', 'offline']);
/** `not_used`: no ONU is connected to the port. */
export const ponStatusEnum = pgEnum('pon_status', ['up', 'down', 'not_used']);
/** `los`: loss of optical signal (fibre cut); `power_off`: the ONU reported a dying gasp. */
export const onuStatusEnum = pgEnum('onu_status', ['online', 'offline', 'los', 'power_off']);
export const deviceTypeEnum = pgEnum('device_type', ['olt', 'pon', 'onu']);
export const severityEnum = pgEnum('severity', ['critical', 'warning', 'minor']);

const updatedAt = () =>
   timestamp({ withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date());

export const olt = pgTable(
   'olt',
   {
      id: serial().primaryKey(),
      name: text().notNull(),
      sysName: text().notNull(),
      ip: text().notNull(),
      mac: text().notNull(),
      model: text().notNull(),
      vendor: vendorEnum().notNull(),
      zone: zoneEnum().notNull(),
      status: oltStatusEnum().notNull().default('online'),
      /** Latest readings (history in olt_metric). */
      temperature: real().notNull().default(0),
      cpuLoad: real().notNull().default(0),
      memoryLoad: real().notNull().default(0),
      statusChangedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
      updatedAt: updatedAt(),
   },
   (t) => [uniqueIndex('olt_ip_idx').on(t.ip), index('olt_status_idx').on(t.status)],
);

export const ponPort = pgTable(
   'pon_port',
   {
      id: serial().primaryKey(),
      oltId: integer()
         .notNull()
         .references(() => olt.id, { onDelete: 'cascade' }),
      portNo: smallint().notNull(),
      status: ponStatusEnum().notNull().default('up'),
      /** °C */
      temperature: real().notNull().default(0),
      /** dBm */
      txPower: real().notNull().default(0),
      /** mA */
      biasCurrent: real().notNull().default(0),
      /** V */
      voltage: real().notNull().default(0),
      statusChangedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
      updatedAt: updatedAt(),
   },
   (t) => [
      uniqueIndex('pon_port_olt_port_idx').on(t.oltId, t.portNo),
      index('pon_port_status_idx').on(t.status),
   ],
);

export const onu = pgTable(
   'onu',
   {
      id: serial().primaryKey(),
      oltId: integer()
         .notNull()
         .references(() => olt.id, { onDelete: 'cascade' }),
      ponPortId: integer()
         .notNull()
         .references(() => ponPort.id, { onDelete: 'cascade' }),
      onuNo: smallint().notNull(),
      /** Copied from the OLT (never changes) so the customer list can filter without joins. */
      zone: zoneEnum().notNull(),
      vendor: vendorEnum().notNull(),
      type: onuTypeEnum().notNull(),
      mac: text().notNull(),
      customerId: text().notNull(),
      customerName: text().notNull(),
      status: onuStatusEnum().notNull().default('online'),
      /** °C */
      temperature: real().notNull().default(0),
      /** V */
      voltage: real().notNull().default(0),
      /** mA */
      biasCurrent: real().notNull().default(0),
      /** dBm */
      txPower: real().notNull().default(0),
      /** dBm */
      rxPower: real().notNull().default(0),
      statusChangedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
      updatedAt: updatedAt(),
   },
   (t) => [
      uniqueIndex('onu_port_no_idx').on(t.ponPortId, t.onuNo),
      index('onu_olt_idx').on(t.oltId),
      index('onu_status_idx').on(t.status, t.zone, t.vendor, t.type),
      index('onu_customer_idx').on(t.customerId),
   ],
);

/**
 * Alarms. Active while `clearedAt` is null. One active alarm per (device, code): the simulator
 * raises it when a reading crosses a threshold and clears it when it recovers.
 */
export const alarm = pgTable(
   'alarm',
   {
      id: bigint({ mode: 'number' }).primaryKey().generatedAlwaysAsIdentity(),
      deviceType: deviceTypeEnum().notNull(),
      oltId: integer()
         .notNull()
         .references(() => olt.id, { onDelete: 'cascade' }),
      ponPortId: integer().references(() => ponPort.id, { onDelete: 'cascade' }),
      onuId: integer().references(() => onu.id, { onDelete: 'cascade' }),
      /** Copied from the OLT so alarm filters need no joins. */
      zone: zoneEnum().notNull(),
      vendor: vendorEnum().notNull(),
      severity: severityEnum().notNull(),
      /** Machine code, e.g. `onu_rx_low`; see server/sim/thresholds.ts. */
      code: text().notNull(),
      /** Human text shown in the "Reason" column. */
      reason: text().notNull(),
      raisedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
      clearedAt: timestamp({ withTimezone: true }),
   },
   (t) => [
      // The alarm list only ever reads ACTIVE alarms: keep that index small with a partial index.
      index('alarm_active_idx')
         .on(t.deviceType, t.severity, t.vendor, t.raisedAt.desc())
         .where(sql`${t.clearedAt} is null`),
      index('alarm_device_idx').on(t.deviceType, t.oltId, t.ponPortId, t.onuId, t.code),
      index('alarm_cleared_idx').on(t.clearedAt),
   ],
);

/** ONU event log ("Log Details"). The fastest-growing table: always read per ONU, newest first. */
export const onuLog = pgTable(
   'onu_log',
   {
      id: bigint({ mode: 'number' }).primaryKey().generatedAlwaysAsIdentity(),
      onuId: integer()
         .notNull()
         .references(() => onu.id, { onDelete: 'cascade' }),
      event: text().notNull(),
      message: text().notNull(),
      loggedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
   },
   (t) => [index('onu_log_onu_idx').on(t.onuId, t.id.desc()), index('onu_log_time_idx').on(t.loggedAt)],
);

/** OLT readings over time (charts). One row per OLT per sample. */
export const oltMetric = pgTable(
   'olt_metric',
   {
      id: bigint({ mode: 'number' }).primaryKey().generatedAlwaysAsIdentity(),
      oltId: integer()
         .notNull()
         .references(() => olt.id, { onDelete: 'cascade' }),
      temperature: real().notNull(),
      cpuLoad: real().notNull(),
      memoryLoad: real().notNull(),
      recordedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
   },
   (t) => [index('olt_metric_olt_time_idx').on(t.oltId, t.recordedAt.desc())],
);

/** Change feed for live updates (see server/live). Small: pruned to the last few thousand entries. */
export const liveEvent = pgTable('live_event', {
   id: bigint({ mode: 'number' }).primaryKey().generatedAlwaysAsIdentity(),
   topics: text().array().notNull(),
   oltIds: integer()
      .array()
      .notNull()
      .default(sql`'{}'::integer[]`),
   createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
});

/** Single row (id = 1): when the network simulator last ran, so only one request runs each tick. */
export const simulatorState = pgTable('simulator_state', {
   id: smallint().primaryKey(),
   lastTickAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
   lastMetricAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
   lastPruneAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
});
