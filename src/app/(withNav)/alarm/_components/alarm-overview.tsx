'use client';

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { CountRow, SectionCard } from '@/components/network/cards';
import { ZoneAlarmChart } from '@/components/network/charts';
import { useListFilters } from '@/components/network/use-list-filters';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { alarmListFilters, DEVICE_TYPES, LABELS } from '@/lib/filters';
import { cn } from '@/lib/utils';
import { useTRPC } from '@/trpc/react';

/** OLT / PON / ONU switch for the whole alarm page (kept in the URL as `deviceType`). */
export function DeviceTypeTabs() {
   const { filters, setFilters } = useListFilters(alarmListFilters);
   return (
      <Tabs
         value={filters.deviceType}
         onValueChange={(v) => setFilters({ deviceType: v as string, severity: undefined })}
      >
         <TabsList>
            {DEVICE_TYPES.map((t) => (
               <TabsTrigger key={t} value={t}>
                  {LABELS.deviceType[t]} alarms
               </TabsTrigger>
            ))}
         </TabsList>
      </Tabs>
   );
}

export function AlarmOverview() {
   const trpc = useTRPC();
   const { filters } = useListFilters(alarmListFilters);
   const byDevice = useQuery(trpc.alarm.byDevice.queryOptions());
   const byZone = useQuery(trpc.alarm.byZone.queryOptions({ deviceType: filters.deviceType }));
   const down = useQuery(trpc.alarm.downCounts.queryOptions());

   return (
      <div className='grid gap-4 xl:grid-cols-[1.1fr_1.4fr_0.9fr]'>
         <SectionCard label='Summary' title='Active alarms by device'>
            <div className='overflow-hidden rounded-lg border'>
               <Table>
                  <TableHeader className='bg-muted/50'>
                     <TableRow className='hover:bg-transparent'>
                        <TableHead>Device</TableHead>
                        <TableHead className='text-right text-destructive'>Critical</TableHead>
                        <TableHead className='text-right text-warning'>Warning</TableHead>
                        <TableHead className='text-right text-info'>Minor</TableHead>
                     </TableRow>
                  </TableHeader>
                  <TableBody>
                     {byDevice.data?.map((r) => (
                        <TableRow
                           key={r.deviceType}
                           className={cn(r.deviceType === filters.deviceType && 'bg-accent/50')}
                        >
                           <TableCell>
                              <Link
                                 href={`/alarm?deviceType=${r.deviceType}`}
                                 className='font-medium text-primary underline-offset-4 hover:underline'
                              >
                                 {LABELS.deviceType[r.deviceType]}
                              </Link>
                           </TableCell>
                           <TableCell className='text-right font-semibold text-destructive tabular-nums'>
                              {r.critical.toLocaleString()}
                           </TableCell>
                           <TableCell className='text-right font-semibold text-warning tabular-nums'>
                              {r.warning.toLocaleString()}
                           </TableCell>
                           <TableCell className='text-right font-semibold text-info tabular-nums'>
                              {r.minor.toLocaleString()}
                           </TableCell>
                        </TableRow>
                     ))}
                  </TableBody>
               </Table>
            </div>
         </SectionCard>
         <SectionCard
            label='By division'
            title={`${LABELS.deviceType[filters.deviceType]} alarms per division`}
         >
            <ZoneAlarmChart data={byZone.data} loading={byZone.isPending} />
         </SectionCard>
         <SectionCard label='Outages' title='Down right now' contentClassName='flex flex-col'>
            <CountRow label='OLT down' value={down.data?.oltDown} href='/devices?status=offline' />
            <CountRow label='PON down' value={down.data?.ponDown} href='/pon' />
            <CountRow label='ONU down' value={down.data?.onuDown} href='/customer-status?down=true' />
         </SectionCard>
      </div>
   );
}
