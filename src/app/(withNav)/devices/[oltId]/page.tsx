import type { Metadata } from 'next';
import { Suspense } from 'react';
import { SectionCard } from '@/components/network/cards';
import { PonTable } from '@/components/network/tables/pon-table';
import { getOlt } from '@/server/queries/olt';
import { idParam } from './_lib';
import { OltCharts, OltInfo, PortIssues } from './_components/overview';

type Props = { params: Promise<{ oltId: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
   const olt = await getOlt(idParam((await params).oltId));
   return { title: olt ? `${olt.name} · Overview` : 'OLT' };
}

export default async function OltOverviewPage({ params }: Props) {
   const oltId = idParam((await params).oltId);
   return (
      <div className='flex flex-col gap-6'>
         <OltInfo oltId={oltId} />
         <OltCharts oltId={oltId} />
         <div className='grid gap-4 xl:grid-cols-[1fr_1.6fr]'>
            <PortIssues oltId={oltId} />
            <SectionCard label='Ports' title='Port overview'>
               <Suspense>
                  <PonTable oltId={oltId} />
               </Suspense>
            </SectionCard>
         </div>
      </div>
   );
}
