import type { Metadata } from 'next';
import { Suspense } from 'react';
import { OltTable } from '@/components/network/tables/olt-table';
import { PageHeader } from '@/components/page-header';

export const metadata: Metadata = { title: 'Devices' };

export default function DevicesPage() {
   return (
      <div className='flex flex-col gap-6'>
         <PageHeader
            eyebrow='Devices'
            title='OLTs'
            description='Every optical line terminal, its PON ports and open issues.'
         />
         <Suspense>
            <OltTable />
         </Suspense>
      </div>
   );
}
