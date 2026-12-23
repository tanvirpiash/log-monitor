import type { Metadata } from 'next';
import { Suspense } from 'react';
import { SectionCard } from '@/components/network/cards';
import { OnuTable } from '@/components/network/tables/onu-table';
import { PageHeader } from '@/components/page-header';
import { DownSummary } from './_components/down-summary';

export const metadata: Metadata = { title: 'Customer status' };

export default function CustomerStatusPage() {
   return (
      <div className='flex flex-col gap-6'>
         <PageHeader
            eyebrow='Customers'
            title='Customer status'
            description='Every customer ONU, its status and signal.'
         />
         <DownSummary />
         <SectionCard label='Customers' title='Customer ONUs'>
            <Suspense>
               <OnuTable scope='network' />
            </Suspense>
         </SectionCard>
      </div>
   );
}
