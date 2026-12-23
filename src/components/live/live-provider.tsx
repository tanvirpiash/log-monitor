'use client';

import { type QueryFilters, useQueryClient } from '@tanstack/react-query';
import { useSubscription } from '@trpc/tanstack-react-query';
import { createContext, useContext, useMemo, useState } from 'react';
import type { LiveMessage, LiveTopic } from '@/server/live/topics';
import { useTRPC } from '@/trpc/react';

type LiveState = {
   /** `connecting` until the first message or after an error; the link retries on its own. */
   status: 'connecting' | 'live' | 'error';
   /** When the network data last changed (server time). */
   lastUpdatedAt: Date | null;
};

const LiveContext = createContext<LiveState>({ status: 'connecting', lastUpdatedAt: null });
export const useLive = () => useContext(LiveContext);

/**
 * One SSE subscription for the whole app (replaces the old per-widget refetch timers).
 * Each message names the topics that changed; only queries that read those topics are
 * invalidated, and React Query refetches just the ones currently on screen.
 */
export function LiveProvider({
   children,
   initialUpdatedAt,
}: {
   children: React.ReactNode;
   initialUpdatedAt: Date | null;
}) {
   const trpc = useTRPC();
   const queryClient = useQueryClient();
   const [lastUpdatedAt, setLastUpdatedAt] = useState<Date | null>(initialUpdatedAt);

   const dependents = useMemo((): Record<LiveTopic, QueryFilters[]> => {
      const counters = [trpc.dashboard.pathFilter(), trpc.alarm.downCounts.pathFilter()];
      return {
         olt: [
            ...counters,
            trpc.olt.list.pathFilter(),
            trpc.olt.byId.pathFilter(),
            trpc.live.status.pathFilter(),
         ],
         pon: [...counters, trpc.pon.pathFilter(), trpc.olt.list.pathFilter(), trpc.olt.byId.pathFilter()],
         onu: [
            ...counters,
            trpc.onu.list.pathFilter(),
            trpc.onu.byNo.pathFilter(),
            trpc.onu.downByZone.pathFilter(),
            trpc.onu.downByVendor.pathFilter(),
            trpc.pon.pathFilter(),
         ],
         alarm: [
            ...counters,
            trpc.alarm.pathFilter(),
            trpc.olt.list.pathFilter(),
            trpc.olt.portIssues.pathFilter(),
         ],
         log: [trpc.onu.logs.pathFilter()],
         metric: [trpc.olt.metrics.pathFilter()],
      };
   }, [trpc]);

   const subscription = useSubscription(
      trpc.live.events.subscriptionOptions(undefined, {
         onData: ({ data }: { data: LiveMessage }) => {
            setLastUpdatedAt(new Date(data.at));
            const filters = data.resync
               ? [{ predicate: () => true } satisfies QueryFilters]
               : [...new Set(data.topics.flatMap((t) => dependents[t] ?? []))];
            for (const filter of filters) void queryClient.invalidateQueries(filter);
         },
      }),
   );

   const status: LiveState['status'] =
      subscription.status === 'pending' ? 'live' : subscription.status === 'error' ? 'error' : 'connecting';

   const value = useMemo(() => ({ status, lastUpdatedAt }), [status, lastUpdatedAt]);
   return <LiveContext value={value}>{children}</LiveContext>;
}
