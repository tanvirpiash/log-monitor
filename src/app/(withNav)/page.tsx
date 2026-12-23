import type { Metadata } from 'next';
import { Suspense } from 'react';
import { SectionCard } from '@/components/network/cards';
import { OltTable } from '@/components/network/tables/olt-table';
import { PageHeader } from '@/components/page-header';
import { DashboardCards } from './_components/dashboard';

export const metadata: Metadata = { title: 'Dashboard' };

export default function DashboardPage() {
   return (
      <div className='flex flex-col gap-6'>
         <PageHeader
            eyebrow='Network overview'
            title='Dashboard'
            description='OLTs, PON ports and customer ONUs across every division.'
         />
         <DashboardCards />
         <SectionCard label='Devices' title='OLT list'>
            <Suspense>
               <OltTable />
            </Suspense>
         </SectionCard>
      </div>
   );
}
