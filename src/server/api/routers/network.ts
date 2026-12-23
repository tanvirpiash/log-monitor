import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import { alarmListFilters, oltListFilters, onuListFilters, ponListFilters } from '@/lib/filters';
import {
   alarmCodeCounts,
   alarmsByDevice,
   alarmsByZone,
   downCounts,
   listAlarms,
   oltPortIssues,
} from '@/server/queries/alarm';
import {
   getOlt,
   listOlts,
   METRIC_WINDOWS,
   type MetricWindow,
   oltMetrics,
   oltStatusCounts,
} from '@/server/queries/olt';
import { getOnu, listOnus, onuDownByVendor, onuDownByZone, onuLogPage } from '@/server/queries/onu';
import { getPort, listPorts } from '@/server/queries/pon';
import { createTRPCRouter, protectedProcedure } from '../trpc';

const id = z.coerce.number().int().positive();
const notFound = (what: string) => new TRPCError({ code: 'NOT_FOUND', message: `${what} not found` });

export const dashboardRouter = createTRPCRouter({
   /** OLT up / down / total cards. */
   oltStatus: protectedProcedure.query(() => oltStatusCounts()),
   /** "PON issue" and "ONU issue" cards. */
   issues: protectedProcedure.query(async () => {
      const [count, down] = await Promise.all([alarmCodeCounts(), downCounts()]);
      return {
         pon: {
            down: down.ponDown,
            highTemperature: count('pon_temp_high'),
            highVoltage: count('pon_voltage_high'),
         },
         onu: {
            down: down.onuDown,
            highTemperature: count('onu_temp_high'),
            txPower: count('onu_tx_abnormal'),
            rxPower: count('onu_rx_low'),
         },
      };
   }),
});

export const oltRouter = createTRPCRouter({
   list: protectedProcedure.input(oltListFilters).query(({ input }) => listOlts(input)),
   byId: protectedProcedure.input(z.object({ id })).query(async ({ input }) => {
      const row = await getOlt(input.id);
      if (!row) throw notFound('OLT');
      return row;
   }),
   metrics: protectedProcedure
      .input(
         z.object({ id, window: z.enum(Object.keys(METRIC_WINDOWS) as [MetricWindow, ...MetricWindow[]]) }),
      )
      .query(({ input }) => oltMetrics(input.id, input.window)),
   portIssues: protectedProcedure.input(z.object({ id })).query(({ input }) => oltPortIssues(input.id)),
});

export const ponRouter = createTRPCRouter({
   list: protectedProcedure.input(ponListFilters).query(({ input }) => listPorts(input)),
   byNo: protectedProcedure.input(z.object({ oltId: id, portNo: id })).query(async ({ input }) => {
      const row = await getPort(input.oltId, input.portNo);
      if (!row) throw notFound('PON port');
      return row;
   }),
});

export const onuRouter = createTRPCRouter({
   list: protectedProcedure.input(onuListFilters).query(({ input }) => listOnus(input)),
   byNo: protectedProcedure.input(z.object({ oltId: id, portNo: id, onuNo: id })).query(async ({ input }) => {
      const row = await getOnu(input.oltId, input.portNo, input.onuNo);
      if (!row) throw notFound('ONU');
      return row;
   }),
   /** Log history, newest first, loaded page by page (infinite query). */
   logs: protectedProcedure
      .input(
         z.object({
            onuId: id,
            limit: z.number().int().min(10).max(100).default(25),
            cursor: z.number().nullish(),
         }),
      )
      .query(({ input }) => onuLogPage(input.onuId, input.cursor ?? null, input.limit)),
   downByZone: protectedProcedure.query(() => onuDownByZone()),
   downByVendor: protectedProcedure.query(() => onuDownByVendor()),
});

export const alarmRouter = createTRPCRouter({
   byDevice: protectedProcedure.query(() => alarmsByDevice()),
   byZone: protectedProcedure
      .input(z.object({ deviceType: alarmListFilters.shape.deviceType }))
      .query(({ input }) => alarmsByZone(input.deviceType)),
   downCounts: protectedProcedure.query(() => downCounts()),
   list: protectedProcedure.input(alarmListFilters).query(({ input }) => listAlarms(input)),
});
