import { tracked } from '@trpc/server';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/server/db';
import { simulatorState } from '@/server/db/schema';
import { latestEventId, readSince } from '@/server/live/feed';
import { maybeTick, TICK_SECONDS } from '@/server/sim/tick';
import { createTRPCRouter, protectedProcedure } from '../trpc';

const sleep = (ms: number, signal?: AbortSignal) =>
   new Promise<void>((resolve) => {
      const timer = setTimeout(resolve, ms);
      signal?.addEventListener('abort', () => {
         clearTimeout(timer);
         resolve();
      });
   });

export const liveRouter = createTRPCRouter({
   /** When the network data last changed ("Last updated …"). */
   status: protectedProcedure.query(async () => {
      const [row] = await db.select().from(simulatorState).where(eq(simulatorState.id, 1));
      return { lastUpdatedAt: row?.lastTickAt ?? null, tickSeconds: TICK_SECONDS };
   }),

   /**
    * Live updates over Server-Sent Events (replaces the old per-widget polling).
    *
    * Each loop runs a simulator tick if one is due, then sends one small message listing what
    * changed since the client's last event. Messages are `tracked()` with the feed id: when the
    * stream reconnects (it ends every few minutes, see `sse.maxDurationMs`) the client sends that
    * id back as `lastEventId` and receives everything it missed.
    */
   events: protectedProcedure
      .input(z.object({ lastEventId: z.string().nullish() }).optional())
      .subscription(async function* ({ input, signal }) {
         let cursor = input?.lastEventId ? Number(input.lastEventId) : await latestEventId();
         if (!Number.isFinite(cursor)) cursor = await latestEventId();

         for (;;) {
            if (signal?.aborted) return;
            await maybeTick();
            const next = await readSince(cursor);
            if (next) {
               cursor = next.cursor;
               yield tracked(String(cursor), next.message);
            }
            await sleep(TICK_SECONDS * 1000, signal);
         }
      }),
});
