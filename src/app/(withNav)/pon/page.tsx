import type { Metadata } from 'next';
import { Suspense } from 'react';
import { PonTable } from '@/components/network/tables/pon-table';
import { PageHeader } from '@/components/page-header';

export const metadata: Metadata = { title: 'PON ports' };

export default function PonPage() {
   return (
      <div className='flex flex-col gap-6'>
         <PageHeader
            eyebrow='Devices'
            title='PON ports'
            description='Ports across every OLT. Shows the ports that are down until you pick another status.'
         />
         <Suspense>
            <PonTable defaultStatus='down' />
         </Suspense>
      </div>
   );
}
