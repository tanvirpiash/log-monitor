import { cn } from '@/lib/utils';

/**
 * Page title in the console style: a mono "eyebrow" label with a cyan marker, a compact
 * title, optional description, and actions aligned to the bottom edge.
 */
export function PageHeader({
   eyebrow,
   title,
   description,
   actions,
   children,
   className,
}: {
   eyebrow?: React.ReactNode;
   title: React.ReactNode;
   description?: React.ReactNode;
   actions?: React.ReactNode;
   children?: React.ReactNode;
   className?: string;
}) {
   return (
      <header className={cn('flex flex-col gap-3 border-b pb-4', className)}>
         <div className='flex flex-wrap items-end justify-between gap-4'>
            <div className='flex min-w-0 flex-col gap-1.5'>
               {eyebrow && (
                  <p className='eyebrow flex items-center gap-2'>
                     <span aria-hidden className='size-1.5 rounded-sm bg-brand-accent' />
                     {eyebrow}
                  </p>
               )}
               <h1 className='text-xl leading-tight font-semibold md:text-2xl'>{title}</h1>
               {description && <p className='text-sm text-muted-foreground'>{description}</p>}
            </div>
            {actions && <div className='flex shrink-0 items-center gap-2'>{actions}</div>}
         </div>
         {children}
      </header>
   );
}
