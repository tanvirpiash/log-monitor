import type { Metadata } from 'next';
import { Suspense } from 'react';
import { SectionCard } from '@/components/network/cards';
import { AlarmTable } from '@/components/network/tables/alarm-table';
import { PageHeader } from '@/components/page-header';
import { AlarmOverview, DeviceTypeTabs } from './_components/alarm-overview';

export const metadata: Metadata = { title: 'Alarms' };

export default function AlarmPage() {
   return (
      <div className='flex flex-col gap-6'>
         <PageHeader
            eyebrow='Monitoring'
            title='Alarms'
            description='Active alarms, raised and cleared automatically as readings change.'
         >
            <Suspense>
               <DeviceTypeTabs />
            </Suspense>
         </PageHeader>
         <Suspense>
            <AlarmOverview />
            <SectionCard label='Active alarms' title='Alarm list'>
               <AlarmTable />
            </SectionCard>
         </Suspense>
      </div>
   );
}
