'use client';

import { Download } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';

/**
 * Downloads the whole filtered list (every page) as an Excel file. The export route applies the
 * same filters as the table, read from the same query string.
 */
export function ExportButton({
   kind,
   query,
   extra,
   className,
}: {
   kind: 'olts' | 'pons' | 'onus' | 'alarms';
   query: string;
   extra?: Record<string, string | number | undefined>;
   className?: string;
}) {
   const params = new URLSearchParams(query);
   params.delete('page');
   for (const [k, v] of Object.entries(extra ?? {})) if (v !== undefined) params.set(k, String(v));
   return (
      <a
         href={`/api/export/${kind}?${params.toString()}`}
         className={cn(buttonVariants({ variant: 'outline', size: 'default' }), 'h-9', className)}
         download
      >
         <Download />
         Excel
      </a>
   );
}
