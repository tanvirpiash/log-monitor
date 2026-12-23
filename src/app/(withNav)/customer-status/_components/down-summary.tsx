'use client';

import { useQuery } from '@tanstack/react-query';
import { CountBubble } from '@/components/network/badges';
import { SectionCard } from '@/components/network/cards';
import { ZoneDownChart } from '@/components/network/charts';
import { useTRPC } from '@/trpc/react';

export function DownSummary() {
   const trpc = useTRPC();
   const byZone = useQuery(trpc.onu.downByZone.queryOptions());
   const byVendor = useQuery(trpc.onu.downByVendor.queryOptions());
   const total = byVendor.data?.reduce((n, r) => n + r.count, 0);

   return (
      <div className='grid gap-4 xl:grid-cols-[2fr_1fr]'>
         <SectionCard label='Customers' title='ONUs down by division'>
            <ZoneDownChart data={byZone.data} loading={byZone.isPending} />
         </SectionCard>
         <SectionCard
            label='Customers'
            title='ONUs down by vendor'
            description={total === undefined ? undefined : `${total.toLocaleString()} ONUs are not online`}
         >
            <ul className='flex flex-col divide-y'>
               {byVendor.data?.map((r) => (
                  <li
                     key={`${r.vendor}-${r.type}`}
                     className='flex items-center justify-between py-3 text-sm'
                  >
                     <span className='font-medium'>
                        {r.vendor} <span className='text-muted-foreground'>{r.type}</span>
                     </span>
                     <CountBubble value={r.count} />
                  </li>
               ))}
               {byVendor.data?.length === 0 && (
                  <li className='py-6 text-center text-sm text-muted-foreground'>Every ONU is online.</li>
               )}
            </ul>
         </SectionCard>
      </div>
   );
}
