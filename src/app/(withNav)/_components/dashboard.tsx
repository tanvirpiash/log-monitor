'use client';

import { useQuery } from '@tanstack/react-query';
import { Activity, CircleAlert, ServerCog, ServerOff } from 'lucide-react';
import { CountRow, SectionCard, StatCard } from '@/components/network/cards';
import { useTRPC } from '@/trpc/react';

/** OLT up / down / total cards + PON and ONU issue cards. Every figure links to its list. */
export function DashboardCards() {
   const trpc = useTRPC();
   const olts = useQuery(trpc.dashboard.oltStatus.queryOptions());
   const issues = useQuery(trpc.dashboard.issues.queryOptions());
   const pon = issues.data?.pon;
   const onu = issues.data?.onu;

   return (
      <div className='grid gap-4 sm:grid-cols-2 xl:grid-cols-[1fr_1fr_1fr_1.3fr_1.3fr]'>
         <StatCard
            label='OLT down'
            value={olts.data?.offline}
            tone='danger'
            icon={ServerOff}
            href='/devices?status=offline'
            note='Unreachable right now'
         />
         <StatCard
            label='OLT up'
            value={olts.data?.online}
            tone='success'
            icon={Activity}
            href='/devices?status=online'
            note='Reporting normally'
         />
         <StatCard
            label='Total OLTs'
            value={olts.data?.total}
            tone='info'
            icon={ServerCog}
            href='/devices'
            note='Across all divisions'
         />
         <SectionCard label='PON issues' icon={CircleAlert} tone='warning' contentClassName='flex flex-col'>
            <CountRow label='PON down' value={pon?.down} href='/pon' />
            <CountRow label='High temperature' value={pon?.highTemperature} href='/alarm?deviceType=pon' />
            <CountRow label='High voltage' value={pon?.highVoltage} href='/alarm?deviceType=pon' />
         </SectionCard>
         <SectionCard label='ONU issues' icon={CircleAlert} tone='warning' contentClassName='flex flex-col'>
            <CountRow label='Low Rx power' value={onu?.rxPower} href='/alarm?deviceType=onu' />
            <CountRow label='Abnormal Tx power' value={onu?.txPower} href='/alarm?deviceType=onu' />
            <CountRow label='High temperature' value={onu?.highTemperature} href='/alarm?deviceType=onu' />
         </SectionCard>
      </div>
   );
}
