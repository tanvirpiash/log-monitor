'use client';

import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { LABELS, PON_STATUSES, ponListFilters, VENDORS, ZONES, titleCase } from '@/lib/filters';
import { celsius, dbm, urls } from '@/lib/network';
import type { RouterOutputs } from '@/server/api/root';
import { useTRPC } from '@/trpc/react';
import { PonStatusBadge } from '../badges';
import { type Column, DataTable, Pager } from '../data-table';
import { ExportButton } from '../export-button';
import { FilterBar, FilterSelect, SearchInput, toOptions } from '../filter-bar';
import { useListFilters } from '../use-list-filters';

type Row = RouterOutputs['pon']['list']['rows'][number];

const portColumns: Column<Row>[] = [
   {
      key: 'portNo',
      header: 'PON',
      sort: 'portNo',
      cell: (r) => (
         <Link
            href={urls.port(r.oltId, r.portNo)}
            className='font-medium text-primary underline-offset-4 hover:underline'
         >
            PON {r.portNo}
         </Link>
      ),
   },
   { key: 'status', header: 'Status', sort: 'status', cell: (r) => <PonStatusBadge status={r.status} /> },
   {
      key: 'temperature',
      header: 'Temperature',
      sort: 'temperature',
      align: 'right',
      cell: (r) => celsius(r.temperature),
   },
   { key: 'txPower', header: 'Transmit power', sort: 'txPower', align: 'right', cell: (r) => dbm(r.txPower) },
   {
      key: 'onus',
      header: 'ONUs down',
      sort: 'onuDown',
      align: 'right',
      cell: (r) => (
         <span>
            <span className={r.onuDown > 0 ? 'font-semibold text-destructive' : ''}>{r.onuDown}</span>
            <span className='text-muted-foreground'> / {r.onuCount}</span>
         </span>
      ),
   },
   {
      key: 'action',
      header: <span className='sr-only'>Open</span>,
      align: 'right',
      cell: (r) => (
         <Link
            href={urls.port(r.oltId, r.portNo)}
            className='inline-flex text-muted-foreground hover:text-foreground'
            aria-label={`Open PON ${r.portNo}`}
         >
            <ChevronRight className='size-4' />
         </Link>
      ),
   },
];

const oltColumns: Column<Row>[] = [
   { key: 'zone', header: 'Division', sort: 'zone', cell: (r) => titleCase(r.zone) },
   {
      key: 'olt',
      header: 'OLT',
      sort: 'olt',
      cell: (r) => (
         <Link href={urls.olt(r.oltId)} className='font-medium underline-offset-4 hover:underline'>
            {r.oltName}
         </Link>
      ),
   },
   { key: 'ip', header: 'OLT IP', cell: (r) => <span className='font-mono text-xs'>{r.oltIp}</span> },
   { key: 'vendor', header: 'Vendor', sort: 'vendor', cell: (r) => r.vendor },
   { key: 'model', header: 'Model', cell: (r) => r.model },
];

/**
 * PON ports. With `oltId` it lists one OLT's ports (OLT overview / PON tab); without it, every
 * port in the network (PON ports page, defaults to the ports that are down).
 */
export function PonTable({
   oltId,
   defaultStatus,
}: {
   oltId?: number;
   defaultStatus?: (typeof PON_STATUSES)[number];
}) {
   const trpc = useTRPC();
   const { filters, setFilters, query } = useListFilters(ponListFilters, { oltId });
   // `defaultStatus` applies until the user picks a status; picking "All" stores `status=all`
   // (not a valid status, so it parses to "no filter") to remember that choice.
   const status = filters.status ?? (query.includes('status=') ? undefined : defaultStatus);
   const effective = {
      ...filters,
      status,
      ...(oltId && !query.includes('sort=') ? { sort: 'portNo' as const } : {}),
   };
   const list = useQuery(trpc.pon.list.queryOptions(effective, { placeholderData: keepPreviousData }));
   const columns = oltId ? portColumns : [...oltColumns, ...portColumns];

   return (
      <div className='flex flex-col gap-4'>
         <FilterBar actions={<ExportButton kind='pons' query={query} extra={{ oltId, status }} />}>
            <FilterSelect
               label='PON status'
               value={status}
               options={toOptions(PON_STATUSES, (s) => LABELS.ponStatus[s])}
               onChange={(s) => setFilters({ status: s ?? (defaultStatus ? 'all' : undefined) })}
            />
            {!oltId && (
               <>
                  <FilterSelect
                     label='Division'
                     value={filters.zone}
                     options={toOptions(ZONES, titleCase)}
                     onChange={(zone) => setFilters({ zone })}
                  />
                  <FilterSelect
                     label='Vendor'
                     value={filters.vendor}
                     options={toOptions(VENDORS)}
                     onChange={(vendor) => setFilters({ vendor })}
                  />
                  <SearchInput
                     value={filters.search}
                     onChange={(search) => setFilters({ search })}
                     placeholder='OLT name, IP or model'
                  />
               </>
            )}
         </FilterBar>
         <DataTable
            rows={list.data?.rows}
            columns={columns}
            rowKey={(r) => r.id}
            loading={list.isPending}
            fetching={list.isFetching}
            empty='No PON ports match these filters.'
            sorting={{
               sort: effective.sort,
               sortDir: filters.sortDir,
               onSort: (sort, sortDir) => setFilters({ sort, sortDir }),
            }}
         />
         <Pager
            page={filters.page}
            pageSize={filters.pageSize}
            total={list.data?.total}
            onChange={(page, pageSize) => setFilters({ page, pageSize })}
         />
      </div>
   );
}
