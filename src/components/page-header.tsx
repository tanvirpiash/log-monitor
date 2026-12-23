import { cn } from '@/lib/utils';

/**
 * Page title in the field-journal style: a mono "eyebrow" label with a terracotta rule,
 * a serif title, optional description, and actions aligned to the bottom edge.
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
      <header className={cn('flex flex-col gap-4 border-b pb-5', className)}>
         <div className='flex flex-wrap items-end justify-between gap-4'>
            <div className='flex min-w-0 flex-col gap-1.5'>
               {eyebrow && (
                  <p className='eyebrow flex items-center gap-2'>
                     <span aria-hidden className='h-px w-5 bg-brand-accent' />
                     {eyebrow}
                  </p>
               )}
               <h1 className='text-2xl leading-tight font-semibold md:text-3xl'>{title}</h1>
               {description && <p className='text-sm text-muted-foreground'>{description}</p>}
            </div>
            {actions && <div className='flex shrink-0 items-center gap-2'>{actions}</div>}
         </div>
         {children}
      </header>
   );
}
