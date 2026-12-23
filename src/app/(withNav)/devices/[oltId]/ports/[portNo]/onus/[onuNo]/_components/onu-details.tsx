'use client';

import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { OnuStatusBadge, Pill } from '@/components/network/badges';
import { Field, ReadingCard, SectionCard } from '@/components/network/cards';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { LABELS, titleCase } from '@/lib/filters';
import { celsius, dateTime, dbm, milliamps, since, urls, volts } from '@/lib/network';
import { useTRPC } from '@/trpc/react';
import { DeviceCrumbs } from '../../../_components/port-info';

const EVENT_TONE = { online: 'success', offline: 'warning', los: 'danger', power_off: 'muted' } as const;

export function OnuDetails({ oltId, portNo, onuNo }: { oltId: number; portNo: number; onuNo: number }) {
   const trpc = useTRPC();
   const { data: u } = useQuery(trpc.onu.byNo.queryOptions({ oltId, portNo, onuNo }));

   return (
      <div className='flex flex-col gap-6'>
         <div className='flex flex-col gap-1.5'>
            <DeviceCrumbs
               oltId={oltId}
               oltName={u?.olt.name}
               items={[{ label: `PON ${portNo}`, href: urls.port(oltId, portNo) }, { label: `ONU ${onuNo}` }]}
            />
            <h2 className='flex flex-wrap items-center gap-3 text-xl font-semibold'>
               {u ? u.customerName : <Skeleton className='h-7 w-48' />}
               {u && <OnuStatusBadge status={u.status} />}
               {u && (
                  <span className='font-sans text-sm font-normal text-muted-foreground'>
                     for {since(u.statusChangedAt)}
                  </span>
               )}
            </h2>
         </div>

         <SectionCard label='ONU'>
            <dl className='grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-4 xl:grid-cols-7'>
               <Field label='Customer ID'>
                  <span className='font-mono'>{u?.customerId ?? '–'}</span>
               </Field>
               <Field label='ONU MAC'>
                  <span className='font-mono'>{u?.mac ?? '–'}</span>
               </Field>
               <Field label='Type'>{u ? `${u.vendor} ${u.type}` : '–'}</Field>
               <Field label='Division'>{u ? titleCase(u.zone) : '–'}</Field>
               <Field label='OLT'>{u?.olt.name ?? '–'}</Field>
               <Field label='OLT IP'>
                  <span className='font-mono'>{u?.olt.ip ?? '–'}</span>
               </Field>
               <Field label='Port / ONU'>
                  {portNo} / {onuNo}
               </Field>
            </dl>
         </SectionCard>

         <div className='grid gap-4 sm:grid-cols-2 xl:grid-cols-5'>
            <ReadingCard
               label='Rx power'
               value={u ? dbm(u.rxPower) : undefined}
               tone={u && u.rxPower < -27 ? 'danger' : 'default'}
            />
            <ReadingCard label='Tx power' value={u ? dbm(u.txPower) : undefined} />
            <ReadingCard label='Temperature' value={u ? celsius(u.temperature) : undefined} />
            <ReadingCard label='Voltage' value={u ? volts(u.voltage) : undefined} />
            <ReadingCard label='Bias current' value={u ? milliamps(u.biasCurrent) : undefined} />
         </div>

         {u && <LogTable onuId={u.id} />}
      </div>
   );
}

/** Log details, newest first, one page at a time (keyset pagination: fast at any history size). */
function LogTable({ onuId }: { onuId: number }) {
   const trpc = useTRPC();
   const logs = useInfiniteQuery(
      trpc.onu.logs.infiniteQueryOptions(
         { onuId, limit: 25 },
         { getNextPageParam: (last) => last.nextCursor },
      ),
   );
   const rows = logs.data?.pages.flatMap((p) => p.items) ?? [];

   return (
      <SectionCard
         label='History'
         title='Log details'
         description='Status changes reported by this ONU (kept for 7 days).'
      >
         <div className='overflow-hidden rounded-xl border'>
            <Table>
               <TableHeader className='bg-muted/50'>
                  <TableRow className='hover:bg-transparent'>
                     <TableHead>Time</TableHead>
                     <TableHead>Event</TableHead>
                     <TableHead>Log</TableHead>
                     <TableHead className='text-right'>Ago</TableHead>
                  </TableRow>
               </TableHeader>
               <TableBody>
                  {logs.isPending &&
                     Array.from({ length: 5 }, (_, i) => (
                        <TableRow key={i}>
                           <TableCell colSpan={4}>
                              <Skeleton className='h-4 w-full' />
                           </TableCell>
                        </TableRow>
                     ))}
                  {rows.map((r) => {
                     const tone = EVENT_TONE[r.event as keyof typeof EVENT_TONE] ?? 'muted';
                     return (
                        <TableRow key={r.id}>
                           <TableCell className='whitespace-nowrap tabular-nums'>
                              {dateTime(r.loggedAt)}
                           </TableCell>
                           <TableCell>
                              <Pill tone={tone}>
                                 {LABELS.onuStatus[r.event as keyof typeof LABELS.onuStatus] ?? r.event}
                              </Pill>
                           </TableCell>
                           <TableCell>{r.message}</TableCell>
                           <TableCell className='text-right whitespace-nowrap text-muted-foreground'>
                              {since(r.loggedAt)}
                           </TableCell>
                        </TableRow>
                     );
                  })}
                  {!logs.isPending && rows.length === 0 && (
                     <TableRow className='hover:bg-transparent'>
                        <TableCell colSpan={4} className='py-10 text-center text-muted-foreground'>
                           No log entries in the last 7 days.
                        </TableCell>
                     </TableRow>
                  )}
               </TableBody>
            </Table>
         </div>
         {logs.hasNextPage && (
            <div className='mt-4 flex justify-center'>
               <Button
                  variant='outline'
                  onClick={() => void logs.fetchNextPage()}
                  disabled={logs.isFetchingNextPage}
               >
                  {logs.isFetchingNextPage ? 'Loading…' : 'Load older entries'}
               </Button>
            </div>
         )}
      </SectionCard>
   );
}
