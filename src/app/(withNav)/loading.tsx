import { Skeleton } from '@/components/ui/skeleton';

export default function Loading() {
   return (
      <div className='flex flex-col gap-6' aria-busy>
         <Skeleton className='h-16 w-72' />
         <div className='grid gap-4 sm:grid-cols-2 xl:grid-cols-4'>
            {Array.from({ length: 4 }, (_, i) => (
               <Skeleton key={i} className='h-32' />
            ))}
         </div>
         <Skeleton className='h-96' />
      </div>
   );
}
