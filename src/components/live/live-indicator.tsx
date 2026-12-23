'use client';

import { formatDistanceToNowStrict } from 'date-fns';
import { useEffect, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { useLive } from './live-provider';

/** Re-renders every few seconds so "12 s ago" stays current. */
function useNow(intervalMs = 5000) {
   const [now, setNow] = useState(() => Date.now());
   useEffect(() => {
      const id = setInterval(() => setNow(Date.now()), intervalMs);
      return () => clearInterval(id);
   }, [intervalMs]);
   return now;
}

export function lastUpdatedText(at: Date | null, now: number) {
   if (!at) return 'waiting for data';
   const seconds = Math.round((now - at.getTime()) / 1000);
   if (seconds < 10) return 'just now';
   return `${formatDistanceToNowStrict(at)} ago`;
}

/** "● Live · updated 12 s ago" pill (replaces the old fake 2-minute countdown). */
export function LiveIndicator({
   tone = 'page',
   className,
}: {
   tone?: 'page' | 'chrome';
   className?: string;
}) {
   const { status, lastUpdatedAt } = useLive();
   const now = useNow();
   const label = status === 'live' ? 'Live' : status === 'error' ? 'Reconnecting' : 'Connecting';
   return (
      <Badge
         variant='outline'
         className={cn(
            'h-7 gap-2 px-3',
            tone === 'chrome'
               ? 'border-sidebar-border text-sidebar-foreground'
               : 'bg-card text-muted-foreground',
            className,
         )}
         title='Data is pushed to this page as it changes (Server-Sent Events)'
      >
         <span className='relative flex size-2'>
            {status === 'live' && (
               <span className='absolute inline-flex size-full animate-ping rounded-full bg-success opacity-60' />
            )}
            <span
               className={cn(
                  'relative inline-flex size-2 rounded-full',
                  status === 'live' ? 'bg-success' : status === 'error' ? 'bg-destructive' : 'bg-warning',
               )}
            />
         </span>
         <span className={tone === 'chrome' ? '' : 'text-foreground'}>{label}</span>
         <span aria-hidden>·</span>
         <span suppressHydrationWarning>updated {lastUpdatedText(lastUpdatedAt, now)}</span>
      </Badge>
   );
}
