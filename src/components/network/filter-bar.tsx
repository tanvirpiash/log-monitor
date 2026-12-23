'use client';

import { Search, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { cn } from '@/lib/utils';

const ALL = '__all__';

/** Labelled select where the first option means "no filter". */
export function FilterSelect({
   label,
   value,
   options,
   onChange,
   allLabel = 'All',
   className,
}: {
   label: string;
   value: string | undefined;
   options: readonly { value: string; label: string }[];
   onChange: (value: string | undefined) => void;
   allLabel?: string;
   className?: string;
}) {
   const items = [{ value: ALL, label: allLabel }, ...options];
   return (
      <Label className={cn('flex min-w-36 flex-col items-stretch gap-1.5', className)}>
         <span className='eyebrow'>{label}</span>
         <Select
            value={value ?? ALL}
            items={items}
            onValueChange={(v) => onChange(v === ALL || v === '' ? undefined : v)}
         >
            <SelectTrigger className='h-9 w-full bg-card'>
               <SelectValue />
            </SelectTrigger>
            <SelectContent>
               {items.map((o) => (
                  <SelectItem key={o.value} value={o.value}>
                     {o.label}
                  </SelectItem>
               ))}
            </SelectContent>
         </Select>
      </Label>
   );
}

/** Search box that waits until typing stops before updating the filter. */
export function SearchInput({
   value,
   onChange,
   placeholder = 'Search',
   className,
}: {
   value: string;
   onChange: (value: string) => void;
   placeholder?: string;
   className?: string;
}) {
   const [text, setText] = useState(value);
   const [synced, setSynced] = useState(value);
   const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

   // Follow outside changes (back/forward navigation, a cleared filter): adjust state while
   // rendering instead of in an effect.
   if (value !== synced) {
      setSynced(value);
      if (value !== text.trim()) setText(value);
   }
   useEffect(() => () => clearTimeout(timer.current), []);

   const type = (next: string) => {
      setText(next);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => onChange(next.trim()), 350);
   };

   return (
      <Label className={cn('flex min-w-56 flex-1 flex-col items-stretch gap-1.5', className)}>
         <span className='eyebrow'>Search</span>
         <span className='relative'>
            <Search className='pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground' />
            <Input
               value={text}
               onChange={(e) => type(e.target.value)}
               placeholder={placeholder}
               className='h-9 bg-card pr-8 pl-9'
               type='search'
            />
            {text && (
               <button
                  type='button'
                  onClick={() => type('')}
                  className='absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5 text-muted-foreground hover:text-foreground'
                  aria-label='Clear search'
               >
                  <X className='size-3.5' />
               </button>
            )}
         </span>
      </Label>
   );
}

/** Row of filters above a table, with actions (export) on the right. */
export function FilterBar({ children, actions }: { children: React.ReactNode; actions?: React.ReactNode }) {
   return (
      <div className='flex flex-wrap items-end gap-3'>
         {children}
         {actions && <div className='ml-auto flex items-end gap-2'>{actions}</div>}
      </div>
   );
}

export const toOptions = <T extends string>(values: readonly T[], label: (v: T) => string = (v) => v) =>
   values.map((v) => ({ value: v, label: label(v) }));
