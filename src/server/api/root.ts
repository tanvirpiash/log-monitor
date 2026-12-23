import type { inferRouterInputs, inferRouterOutputs } from '@trpc/server';
import { liveRouter } from './routers/live';
import { alarmRouter, dashboardRouter, oltRouter, onuRouter, ponRouter } from './routers/network';
import { createCallerFactory, createTRPCRouter } from './trpc';

export const appRouter = createTRPCRouter({
   dashboard: dashboardRouter,
   olt: oltRouter,
   pon: ponRouter,
   onu: onuRouter,
   alarm: alarmRouter,
   live: liveRouter,
});

export type AppRouter = typeof appRouter;
export type RouterInputs = inferRouterInputs<AppRouter>;
export type RouterOutputs = inferRouterOutputs<AppRouter>;

export const createCaller = createCallerFactory(appRouter);
