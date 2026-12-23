import { ArrowRight } from 'lucide-react';
import Link from 'next/link';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';

/**
 * "View →" at the end of a table row: a small outlined shadcn button in the accent colour, so the
 * way into a device is obvious (the old bare chevron was easy to miss).
 */
export function RowLink({ href, label }: { href: string; label: string }) {
   return (
      <Link
         href={href}
         aria-label={label}
         className={cn(
            buttonVariants({ variant: 'outline', size: 'sm' }),
            'h-7 gap-1 border-primary/40 bg-transparent px-2.5 font-mono text-xs text-primary hover:border-primary hover:bg-primary/10 hover:text-primary',
         )}
      >
         View
         <ArrowRight className='size-3.5' />
      </Link>
   );
}
