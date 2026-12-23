import { notFound } from 'next/navigation';
import { getOlt } from '@/server/queries/olt';
import { OltHeader } from './_components/olt-header';
import { idParam } from './_lib';

export default async function OltLayout({
   children,
   params,
}: {
   children: React.ReactNode;
   params: Promise<{ oltId: string }>;
}) {
   const oltId = idParam((await params).oltId);
   if (!(await getOlt(oltId))) notFound();
   return (
      <div className='flex flex-col gap-6'>
         <OltHeader oltId={oltId} />
         {children}
      </div>
   );
}
