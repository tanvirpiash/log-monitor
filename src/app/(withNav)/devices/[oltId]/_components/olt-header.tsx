'use client';

import { useQuery } from '@tanstack/react-query';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { OltStatusBadge } from '@/components/network/badges';
import {
   Breadcrumb,
   BreadcrumbItem,
   BreadcrumbLink,
   BreadcrumbList,
   BreadcrumbPage,
   BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';
import { Skeleton } from '@/components/ui/skeleton';
import { titleCase } from '@/lib/filters';
import { since, urls } from '@/lib/network';
import { cn } from '@/lib/utils';
import { useTRPC } from '@/trpc/react';

/** OLT identity panel + section tabs, shared by every page under /devices/[oltId]. */
export function OltHeader({ oltId }: { oltId: number }) {
   const trpc = useTRPC();
   const pathname = usePathname();
   const { data: o } = useQuery(trpc.olt.byId.queryOptions({ id: oltId }));

   const tabs = [
      { href: urls.olt(oltId), label: 'Overview', active: pathname === urls.olt(oltId) },
      { href: urls.oltPorts(oltId), label: 'PON ports', active: pathname.startsWith(urls.oltPorts(oltId)) },
      { href: urls.oltOnus(oltId), label: 'ONUs', active: pathname.startsWith(urls.oltOnus(oltId)) },
   ];

   return (
      <header className='flex flex-col gap-5 border-b pb-0'>
         <div className='flex flex-wrap items-center gap-4'>
            <span className='flex size-14 shrink-0 items-center justify-center rounded-xl bg-sidebar'>
               <Image src='/logo-white.svg' alt='' width={30} height={30} />
            </span>
            <div className='flex min-w-0 flex-col gap-1'>
               <Breadcrumb>
                  <BreadcrumbList className='eyebrow'>
                     <BreadcrumbItem>
                        <span aria-hidden className='h-px w-5 bg-brand-accent' />
                        <BreadcrumbLink render={<Link href='/devices' />}>Devices</BreadcrumbLink>
                     </BreadcrumbItem>
                     <BreadcrumbSeparator />
                     <BreadcrumbItem>
                        <BreadcrumbPage className='text-muted-foreground'>OLT</BreadcrumbPage>
                     </BreadcrumbItem>
                  </BreadcrumbList>
               </Breadcrumb>
               {o ? (
                  <h1 className='truncate text-2xl leading-tight font-semibold md:text-3xl'>{o.name}</h1>
               ) : (
                  <Skeleton className='h-8 w-64' />
               )}
               {o && (
                  <p className='flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground'>
                     <span className='font-mono'>{o.ip}</span>
                     <span aria-hidden>·</span>
                     {titleCase(o.zone)}
                     <span aria-hidden>·</span>
                     {o.vendor} {o.model}
                     <OltStatusBadge status={o.status} />
                     <span className='text-xs'>for {since(o.statusChangedAt)}</span>
                  </p>
               )}
            </div>
         </div>
         <nav className='-mb-px flex gap-1 overflow-x-auto' aria-label='OLT sections'>
            {tabs.map((t) => (
               <Link
                  key={t.href}
                  href={t.href}
                  aria-current={t.active ? 'page' : undefined}
                  className={cn(
                     'border-b-2 px-4 py-2.5 text-sm font-medium whitespace-nowrap transition-colors',
                     t.active
                        ? 'border-brand-accent text-foreground'
                        : 'border-transparent text-muted-foreground hover:text-foreground',
                  )}
               >
                  {t.label}
               </Link>
            ))}
         </nav>
      </header>
   );
}
