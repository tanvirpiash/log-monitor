import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { SectionCard } from '@/components/network/cards';
import { OnuTable } from '@/components/network/tables/onu-table';
import { getPort } from '@/server/queries/pon';
import { idParam } from '../../_lib';
import { PortInfo } from './_components/port-info';

type Props = { params: Promise<{ oltId: string; portNo: string }> };

const load = async (params: Props['params']) => {
   const p = await params;
   return getPort(idParam(p.oltId), idParam(p.portNo));
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
   const port = await load(params);
   return { title: port ? `${port.olt.name} · PON ${port.portNo}` : 'PON port' };
}

export default async function PortPage({ params }: Props) {
   const port = await load(params);
   if (!port) notFound();
   return (
      <div className='flex flex-col gap-6'>
         <PortInfo oltId={port.olt.id} portNo={port.portNo} />
         <SectionCard label='Customers' title='ONU overview'>
            <Suspense>
               <OnuTable scope='port' oltId={port.olt.id} ponPortId={port.id} />
            </Suspense>
         </SectionCard>
      </div>
   );
}
