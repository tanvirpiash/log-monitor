import type { Metadata } from 'next';
import { Suspense } from 'react';
import { PonTable } from '@/components/network/tables/pon-table';
import { getOlt } from '@/server/queries/olt';
import { idParam } from '../_lib';

type Props = { params: Promise<{ oltId: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
   const olt = await getOlt(idParam((await params).oltId));
   return { title: olt ? `${olt.name} · PON ports` : 'PON ports' };
}

export default async function OltPortsPage({ params }: Props) {
   const oltId = idParam((await params).oltId);
   return (
      <Suspense>
         <PonTable oltId={oltId} />
      </Suspense>
   );
}
