'use client';

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { PonStatusBadge } from '@/components/network/badges';
import { ReadingCard } from '@/components/network/cards';
import {
   Breadcrumb,
   BreadcrumbItem,
   BreadcrumbLink,
   BreadcrumbList,
   BreadcrumbPage,
   BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';
import { celsius, dbm, milliamps, since, urls, volts } from '@/lib/network';
import { useTRPC } from '@/trpc/react';

/** OLT › PON n › ONU m trail; the last item is the current page. */
export function DeviceCrumbs({
   oltId,
   oltName,
   items,
}: {
   oltId: number;
   oltName?: string;
   items: { label: string; href?: string }[];
}) {
   return (
      <Breadcrumb>
         <BreadcrumbList>
            <BreadcrumbItem>
               <BreadcrumbLink render={<Link href={urls.oltPorts(oltId)} />}>
                  {oltName ?? 'OLT'}
               </BreadcrumbLink>
            </BreadcrumbItem>
            {items.map((item) => (
               <span key={item.label} className='contents'>
                  <BreadcrumbSeparator />
                  <BreadcrumbItem>
                     {item.href ? (
                        <BreadcrumbLink render={<Link href={item.href} />}>{item.label}</BreadcrumbLink>
                     ) : (
                        <BreadcrumbPage>{item.label}</BreadcrumbPage>
                     )}
                  </BreadcrumbItem>
               </span>
            ))}
         </BreadcrumbList>
      </Breadcrumb>
   );
}

export function PortInfo({ oltId, portNo }: { oltId: number; portNo: number }) {
   const trpc = useTRPC();
   const { data: p } = useQuery(trpc.pon.byNo.queryOptions({ oltId, portNo }));
   return (
      <div className='flex flex-col gap-4'>
         <div className='flex flex-wrap items-end justify-between gap-3'>
            <div className='flex flex-col gap-1.5'>
               <DeviceCrumbs oltId={oltId} oltName={p?.olt.name} items={[{ label: `PON ${portNo}` }]} />
               <h2 className='flex flex-wrap items-center gap-3 text-xl font-semibold'>
                  PON port {portNo}
                  {p && <PonStatusBadge status={p.status} />}
                  {p && (
                     <span className='font-sans text-sm font-normal text-muted-foreground'>
                        for {since(p.statusChangedAt)}
                     </span>
                  )}
               </h2>
            </div>
            {p && (
               <p className='text-sm text-muted-foreground'>
                  <span className='font-semibold text-foreground tabular-nums'>{p.onus.online}</span> of{' '}
                  {p.onus.total} ONUs online
               </p>
            )}
         </div>
         <div className='grid gap-4 sm:grid-cols-2 xl:grid-cols-4'>
            <ReadingCard label='Transmit power' value={p ? dbm(p.txPower) : undefined} />
            <ReadingCard label='Bias current' value={p ? milliamps(p.biasCurrent) : undefined} />
            <ReadingCard label='Voltage' value={p ? volts(p.voltage) : undefined} />
            <ReadingCard
               label='Temperature'
               value={p ? celsius(p.temperature) : undefined}
               tone={p && p.temperature >= 65 ? 'danger' : 'default'}
            />
         </div>
      </div>
   );
}
