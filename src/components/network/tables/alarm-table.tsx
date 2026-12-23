'use client';

import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { ChevronRight } from 'lucide-react';
import Link from 'next/link';
import {
   type AlarmListFilters,
   alarmListFilters,
   LABELS,
   SEVERITIES,
   VENDORS,
   ZONES,
   titleCase,
} from '@/lib/filters';
import { dateTime, since, urls } from '@/lib/network';
import type { RouterOutputs } from '@/server/api/root';
import { useTRPC } from '@/trpc/react';
import { SeverityBadge } from '../badges';
import { type Column, DataTable, Pager } from '../data-table';
import { ExportButton } from '../export-button';
import { FilterBar, FilterSelect, SearchInput, toOptions } from '../filter-bar';
import { useListFilters } from '../use-list-filters';

type Row = RouterOutputs['alarm']['list']['rows'][number];

const target = (r: Row) =>
   r.onuNo != null && r.portNo != null
      ? urls.onu(r.oltId, r.portNo, r.onuNo)
      : r.portNo != null
        ? urls.port(r.oltId, r.portNo)
        : urls.olt(r.oltId);

/** Columns for one device type's alarm list (PON / ONU add their position columns). */
function alarmColumns(type: AlarmListFilters['deviceType']): Column<Row>[] {
   return [
      {
         key: 'severity',
         header: 'Severity',
         sort: 'severity',
         cell: (r) => <SeverityBadge severity={r.severity} />,
      },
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
      ...(type !== 'olt'
         ? [{ key: 'pon', header: 'PON', align: 'right', cell: (r) => r.portNo } satisfies Column<Row>]
         : []),
      ...(type === 'onu'
         ? [
              { key: 'onu', header: 'ONU', align: 'right', cell: (r) => r.onuNo } satisfies Column<Row>,
              {
                 key: 'customer',
                 header: 'Customer',
                 cell: (r) => <span className='font-mono text-xs'>{r.customerId}</span>,
              } satisfies Column<Row>,
           ]
         : []),
      { key: 'ip', header: 'OLT IP', cell: (r) => <span className='font-mono text-xs'>{r.oltIp}</span> },
      { key: 'vendor', header: 'Vendor', cell: (r) => r.vendor },
      { key: 'reason', header: 'Reason', cell: (r) => r.reason, className: 'max-w-72 truncate' },
      {
         key: 'raisedAt',
         header: 'Raised',
         sort: 'raisedAt',
         cell: (r) => (
            <span title={dateTime(r.raisedAt)} className='text-muted-foreground'>
               {since(r.raisedAt)} ago
            </span>
         ),
      },
      {
         key: 'action',
         header: <span className='sr-only'>Open device</span>,
         align: 'right',
         cell: (r) => (
            <Link
               href={target(r)}
               className='inline-flex text-muted-foreground hover:text-foreground'
               aria-label='Open device'
            >
               <ChevronRight className='size-4' />
            </Link>
         ),
      },
   ];
}

/** Active alarms of the device type chosen on the Alarms page. */
export function AlarmTable() {
   const trpc = useTRPC();
   const { filters, setFilters, query } = useListFilters(alarmListFilters);
   const list = useQuery(trpc.alarm.list.queryOptions(filters, { placeholderData: keepPreviousData }));
   const type = filters.deviceType;

   const columns = alarmColumns(type);

   return (
      <div className='flex flex-col gap-4'>
         <FilterBar actions={<ExportButton kind='alarms' query={query} />}>
            <FilterSelect
               label='Severity'
               value={filters.severity}
               options={toOptions(SEVERITIES, (s) => LABELS.severity[s])}
               onChange={(severity) => setFilters({ severity })}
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
               placeholder={type === 'onu' ? 'OLT, IP, reason or customer ID' : 'OLT name, IP or reason'}
            />
         </FilterBar>
         <DataTable
            rows={list.data?.rows}
            columns={columns}
            rowKey={(r) => r.id}
            loading={list.isPending}
            fetching={list.isFetching}
            empty={`No active ${LABELS.deviceType[type]} alarms match these filters.`}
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
