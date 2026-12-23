'use client';

import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from '@/components/ui/empty';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { PAGE_SIZES } from '@/lib/filters';
import { cn } from '@/lib/utils';

export type Column<T> = {
   key: string;
   header: React.ReactNode;
   cell: (row: T) => React.ReactNode;
   /** Server sort key; the header becomes a sort toggle. */
   sort?: string;
   align?: 'left' | 'right' | 'center';
   className?: string;
};

type Sorting = {
   sort: string;
   sortDir: 'asc' | 'desc';
   onSort: (sort: string, sortDir: 'asc' | 'desc') => void;
};

type Key = string | number;

/**
 * Rows whose data changed since the previous refetch of the SAME page (a live update), so they
 * can flash. A page / filter change brings new rows, which never flash. `generation` remounts the
 * flashing rows so the animation replays on every update.
 */
function useChangedRows<T>(rows: T[] | undefined, rowKey: (row: T) => Key) {
   const [state, setState] = useState<{
      rows?: T[];
      sigs: Map<Key, string>;
      changed: Set<Key>;
      generation: number;
   }>({
      sigs: new Map(),
      changed: new Set(),
      generation: 0,
   });
   if (rows && rows !== state.rows) {
      const sigs = new Map(rows.map((r) => [rowKey(r), JSON.stringify(r)] as const));
      const changed = new Set<Key>();
      for (const [key, sig] of sigs) {
         const before = state.sigs.get(key);
         if (before !== undefined && before !== sig) changed.add(key);
      }
      setState({ rows, sigs, changed, generation: state.generation + 1 });
   }
   return state;
}

/**
 * Table for server-paginated data. It only ever holds one page of rows: sorting, filtering and
 * paging all happen on the database, so it stays fast however large the list grows.
 */
export function DataTable<T>({
   rows,
   columns,
   rowKey,
   loading,
   fetching,
   empty = 'Nothing to show.',
   sorting,
   className,
}: {
   rows: T[] | undefined;
   columns: Column<T>[];
   rowKey: (row: T) => string | number;
   loading?: boolean;
   /** Background refresh (live update / page change): dims the rows instead of a skeleton. */
   fetching?: boolean;
   empty?: React.ReactNode;
   sorting?: Sorting;
   className?: string;
}) {
   const align = (a: Column<T>['align']) =>
      a === 'right' ? 'data text-right' : a === 'center' ? 'text-center' : 'text-left';
   const { changed, generation } = useChangedRows(rows, rowKey);

   return (
      <div className={cn('overflow-hidden rounded-lg border bg-card', className)}>
         <Table>
            <TableHeader className='bg-muted/50'>
               <TableRow className='hover:bg-transparent'>
                  {columns.map((c) => {
                     const active = sorting && c.sort === sorting.sort;
                     return (
                        <TableHead
                           key={c.key}
                           className={cn(
                              'h-9 text-xs font-medium whitespace-nowrap text-muted-foreground',
                              align(c.align),
                              c.className,
                           )}
                           aria-sort={
                              active ? (sorting.sortDir === 'asc' ? 'ascending' : 'descending') : undefined
                           }
                        >
                           {c.sort && sorting ? (
                              <button
                                 type='button'
                                 onClick={() =>
                                    sorting.onSort(
                                       c.sort!,
                                       active && sorting.sortDir === 'asc' ? 'desc' : 'asc',
                                    )
                                 }
                                 className={cn(
                                    'inline-flex items-center gap-1 rounded font-medium hover:text-foreground',
                                    active && 'text-foreground',
                                 )}
                              >
                                 {c.header}
                                 {active ? (
                                    sorting.sortDir === 'asc' ? (
                                       <ArrowUp className='size-3.5' />
                                    ) : (
                                       <ArrowDown className='size-3.5' />
                                    )
                                 ) : (
                                    <ArrowUpDown className='size-3.5 opacity-40' />
                                 )}
                              </button>
                           ) : (
                              c.header
                           )}
                        </TableHead>
                     );
                  })}
               </TableRow>
            </TableHeader>
            <TableBody className={cn('transition-opacity', fetching && !loading && 'opacity-70')}>
               {loading || !rows ? (
                  Array.from({ length: 6 }, (_, i) => (
                     <TableRow key={i}>
                        {columns.map((c) => (
                           <TableCell key={c.key}>
                              <Skeleton className='h-4 w-full max-w-32' />
                           </TableCell>
                        ))}
                     </TableRow>
                  ))
               ) : rows.length === 0 ? (
                  <TableRow className='hover:bg-transparent'>
                     <TableCell colSpan={columns.length} className='p-0'>
                        <Empty className='py-12'>
                           <EmptyHeader>
                              <EmptyTitle>Nothing here</EmptyTitle>
                              <EmptyDescription>{empty}</EmptyDescription>
                           </EmptyHeader>
                        </Empty>
                     </TableCell>
                  </TableRow>
               ) : (
                  rows.map((row) => {
                     const key = rowKey(row);
                     const flash = changed.has(key);
                     return (
                        <TableRow
                           key={flash ? `${key}:${generation}` : key}
                           className={cn('text-[13px]', flash && 'animate-flash')}
                        >
                           {columns.map((c) => (
                              <TableCell
                                 key={c.key}
                                 className={cn('py-1.5 whitespace-nowrap', align(c.align), c.className)}
                              >
                                 {c.cell(row)}
                              </TableCell>
                           ))}
                        </TableRow>
                     );
                  })
               )}
            </TableBody>
         </Table>
      </div>
   );
}

/** "1–20 of 10,538" + rows-per-page + previous / next. */
export function Pager({
   page,
   pageSize,
   total,
   onChange,
}: {
   page: number;
   pageSize: number;
   total: number | undefined;
   onChange: (page: number, pageSize: number) => void;
}) {
   const count = total ?? 0;
   const pages = Math.max(1, Math.ceil(count / pageSize));
   const from = count === 0 ? 0 : (page - 1) * pageSize + 1;
   const to = Math.min(page * pageSize, count);
   const sizes = PAGE_SIZES.map((n) => ({ value: String(n), label: String(n) }));

   return (
      <div className='flex flex-wrap items-center justify-between gap-3 px-1 text-sm text-muted-foreground'>
         <span className='tabular-nums'>
            {total === undefined
               ? 'Loading…'
               : `${from.toLocaleString()}–${to.toLocaleString()} of ${count.toLocaleString()}`}
         </span>
         <div className='flex items-center gap-3'>
            <span className='flex items-center gap-2'>
               Rows
               <Select value={String(pageSize)} items={sizes} onValueChange={(v) => onChange(1, Number(v))}>
                  <SelectTrigger className='h-8 w-18 bg-card'>
                     <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                     {sizes.map((s) => (
                        <SelectItem key={s.value} value={s.value}>
                           {s.label}
                        </SelectItem>
                     ))}
                  </SelectContent>
               </Select>
            </span>
            <span className='tabular-nums'>
               Page {Math.min(page, pages)} of {pages.toLocaleString()}
            </span>
            <span className='flex gap-1'>
               <Button
                  variant='outline'
                  size='icon-sm'
                  disabled={page <= 1}
                  onClick={() => onChange(page - 1, pageSize)}
                  aria-label='Previous page'
               >
                  <ChevronLeft />
               </Button>
               <Button
                  variant='outline'
                  size='icon-sm'
                  disabled={page >= pages}
                  onClick={() => onChange(page + 1, pageSize)}
                  aria-label='Next page'
               >
                  <ChevronRight />
               </Button>
            </span>
         </div>
      </div>
   );
}
