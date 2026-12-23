'use client';

import { keepPreviousData, useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { LABELS, OLT_STATUSES, oltListFilters, VENDORS, ZONES, titleCase } from '@/lib/filters';
import { urls } from '@/lib/network';
import type { RouterOutputs } from '@/server/api/root';
import { useTRPC } from '@/trpc/react';
import { CountBubble, OltStatusBadge } from '../badges';
import { type Column, DataTable, Pager } from '../data-table';
import { ExportButton } from '../export-button';
import { FilterBar, FilterSelect, SearchInput, toOptions } from '../filter-bar';
import { useListFilters } from '../use-list-filters';

type Row = RouterOutputs['olt']['list']['rows'][number];

const columns: Column<Row>[] = [
   {
      key: 'name',
      header: 'OLT name',
      sort: 'name',
      cell: (r) => (
         <Link href={urls.olt(r.id)} className='font-medium text-primary underline-offset-4 hover:underline'>
            {r.name}
         </Link>
      ),
   },
   { key: 'zone', header: 'Division', sort: 'zone', cell: (r) => titleCase(r.zone) },
   { key: 'vendor', header: 'Vendor', sort: 'vendor', cell: (r) => r.vendor },
   {
      key: 'ip',
      header: 'OLT IP',
      sort: 'ip',
      cell: (r) => <span className='font-mono text-xs'>{r.ip}</span>,
   },
   { key: 'status', header: 'Status', sort: 'status', cell: (r) => <OltStatusBadge status={r.status} /> },
   { key: 'ponCount', header: 'PON ports', sort: 'ponCount', align: 'right', cell: (r) => r.ponCount },
   {
      key: 'ponDown',
      header: 'PON down',
      sort: 'ponDown',
      align: 'right',
      cell: (r) => <span className={r.ponDown > 0 ? 'font-semibold text-destructive' : ''}>{r.ponDown}</span>,
   },
   {
      key: 'issues',
      header: 'Issues',
      sort: 'issues',
      align: 'center',
      cell: (r) => (
         <Link href={urls.olt(r.id)} aria-label={`${r.issues} active alarms on ${r.name}`}>
            <CountBubble value={r.issues} />
         </Link>
      ),
   },
];

/** All OLTs with status / division / vendor filters (Dashboard, Devices). */
export function OltTable() {
   const trpc = useTRPC();
   const { filters, setFilters, query } = useListFilters(oltListFilters);
   const list = useQuery(trpc.olt.list.queryOptions(filters, { placeholderData: keepPreviousData }));

   return (
      <div className='flex flex-col gap-4'>
         <FilterBar actions={<ExportButton kind='olts' query={query} />}>
            <FilterSelect
               label='OLT status'
               value={filters.status}
               options={toOptions(OLT_STATUSES, (s) => LABELS.oltStatus[s])}
               onChange={(status) => setFilters({ status })}
            />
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
               placeholder='Name, IP or model'
            />
         </FilterBar>
         <DataTable
            rows={list.data?.rows}
            columns={columns}
            rowKey={(r) => r.id}
            loading={list.isPending}
            fetching={list.isFetching}
            empty='No OLTs match these filters.'
            sorting={{
               sort: filters.sort,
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
