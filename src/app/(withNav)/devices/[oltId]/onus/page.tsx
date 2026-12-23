import type { Metadata } from 'next';
import { Suspense } from 'react';
import { OnuTable } from '@/components/network/tables/onu-table';
import { getOlt } from '@/server/queries/olt';
import { idParam } from '../_lib';

type Props = { params: Promise<{ oltId: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
   const olt = await getOlt(idParam((await params).oltId));
   return { title: olt ? `${olt.name} · ONUs` : 'ONUs' };
}

export default async function OltOnusPage({ params }: Props) {
   const oltId = idParam((await params).oltId);
   return (
      <Suspense>
         <OnuTable scope='olt' oltId={oltId} />
      </Suspense>
   );
}
