import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getOnu } from '@/server/queries/onu';
import { idParam } from '../../../../_lib';
import { OnuDetails } from './_components/onu-details';

type Props = { params: Promise<{ oltId: string; portNo: string; onuNo: string }> };

const load = async (params: Props['params']) => {
   const p = await params;
   return getOnu(idParam(p.oltId), idParam(p.portNo), idParam(p.onuNo));
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
   const onu = await load(params);
   return { title: onu ? `ONU ${onu.port.portNo}/${onu.onuNo} · ${onu.customerId}` : 'ONU' };
}

export default async function OnuPage({ params }: Props) {
   const onu = await load(params);
   if (!onu) notFound();
   return <OnuDetails oltId={onu.olt.id} portNo={onu.port.portNo} onuNo={onu.onuNo} />;
}
