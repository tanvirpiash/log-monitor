'use client';

import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { LABELS, ONU_STATUSES, ONU_TYPES, onuListFilters, VENDORS, ZONES, titleCase } from '@/lib/filters';
import { celsius, dbm, milliamps, since, urls, volts } from '@/lib/network';
import { cn } from '@/lib/utils';
import type { RouterOutputs } from '@/server/api/root';
import { useTRPC } from '@/trpc/react';
import { OnuStatusBadge } from '../badges';
import { type Column, DataTable, Pager } from '../data-table';
import { ExportButton } from '../export-button';
import { FilterBar, FilterSelect, SearchInput, toOptions } from '../filter-bar';
import { useListFilters } from '../use-list-filters';

type Row = RouterOutputs['onu']['list']['rows'][number];

/** Rx power colour: the alarm thresholds (−27 / −30 dBm) drive it, not the column. */
const rxTone = (rx: number) =>
   rx < -30 ? 'text-destructive font-semibold' : rx < -27 ? 'text-warning font-semibold' : '';

const col = {
   division: {
      key: 'zone',
      header: 'Division',
      sort: 'zone',
      cell: (r) => titleCase(r.zone),
   } satisfies Column<Row>,
   olt: {
      key: 'olt',
      header: 'OLT',
      sort: 'olt',
      cell: (r) => (
         <Link href={urls.olt(r.oltId)} className='underline-offset-4 hover:underline'>
            {r.oltName}
         </Link>
      ),
   } satisfies Column<Row>,
   /** Not shown in the tables (search and the Excel export cover it). */
   oltIp: {
      key: 'oltIp',
      header: 'OLT IP',
      cell: (r) => <span className='font-mono text-xs'>{r.oltIp}</span>,
   } satisfies Column<Row>,
   pon: {
      key: 'portNo',
      header: 'PON',
      sort: 'portNo',
      align: 'right',
      cell: (r) => (
         <Link
            href={urls.port(r.oltId, r.portNo)}
            className='text-primary underline-offset-4 hover:underline'
         >
            {r.portNo}
         </Link>
      ),
   } satisfies Column<Row>,
   onu: {
      key: 'onuNo',
      header: 'ONU',
      sort: 'onuNo',
      align: 'right',
      cell: (r) => r.onuNo,
   } satisfies Column<Row>,
   vendor: { key: 'vendor', header: 'Vendor', cell: (r) => `${r.vendor} ${r.type}` } satisfies Column<Row>,
   model: { key: 'model', header: 'OLT model', cell: (r) => r.model } satisfies Column<Row>,
   customerId: {
      key: 'customerId',
      header: 'Customer ID',
      sort: 'customerId',
      cell: (r) => <span className='font-mono text-xs'>{r.customerId}</span>,
   } satisfies Column<Row>,
   customerName: {
      key: 'customerName',
      header: 'Customer',
      cell: (r) => r.customerName,
   } satisfies Column<Row>,
   mac: {
      key: 'mac',
      header: 'ONU MAC',
      cell: (r) => <span className='font-mono text-xs'>{r.mac}</span>,
   } satisfies Column<Row>,
   status: {
      key: 'status',
      header: 'Status',
      sort: 'status',
      cell: (r) => (
         <span className='flex items-center gap-2'>
            <OnuStatusBadge status={r.status} />
            {r.status !== 'online' && (
               <span className='text-xs text-muted-foreground'>{since(r.statusChangedAt)}</span>
            )}
         </span>
      ),
   } satisfies Column<Row>,
   temp: {
      key: 'temperature',
      header: 'Temp',
      sort: 'temperature',
      align: 'right',
      cell: (r) => celsius(r.temperature),
   } satisfies Column<Row>,
   volt: {
      key: 'voltage',
      header: 'Voltage',
      align: 'right',
      cell: (r) => volts(r.voltage),
   } satisfies Column<Row>,
   bias: {
      key: 'bias',
      header: 'Bias',
      align: 'right',
      cell: (r) => milliamps(r.biasCurrent),
   } satisfies Column<Row>,
   tx: {
      key: 'txPower',
      header: 'Tx power',
      sort: 'txPower',
      align: 'right',
      cell: (r) => dbm(r.txPower),
   } satisfies Column<Row>,
   rx: {
      key: 'rxPower',
      header: 'Rx power',
      sort: 'rxPower',
      align: 'right',
      cell: (r) => <span className={cn('tabular-nums', rxTone(r.rxPower))}>{dbm(r.rxPower)}</span>,
   } satisfies Column<Row>,
   open: {
      key: 'action',
      header: <span className='sr-only'>Open</span>,
      align: 'right',
      cell: (r) => (
         <Link
            href={urls.onu(r.oltId, r.portNo, r.onuNo)}
            className='inline-flex text-muted-foreground hover:text-foreground'
            aria-label={`Open ONU ${r.portNo}/${r.onuNo}`}
         >
            <ChevronRight className='size-4' />
         </Link>
      ),
   } satisfies Column<Row>,
};

/**
 * ONUs (customers).
 * - `scope="network"`: Customer Status — every ONU, filters for division / vendor / type / status.
 * - `scope="olt"`: one OLT's ONUs (ONU tab); `scope="port"`: one PON port's ONUs (PON details).
 */
export function OnuTable({
   scope,
   oltId,
   ponPortId,
}: {
   scope: 'network' | 'olt' | 'port';
   oltId?: number;
   ponPortId?: number;
}) {
   const trpc = useTRPC();
   const { filters, setFilters, query } = useListFilters(onuListFilters, { oltId, ponPortId });
   const list = useQuery(trpc.onu.list.queryOptions(filters, { placeholderData: keepPreviousData }));

   const columns: Column<Row>[] =
      scope === 'network'
         ? [
              col.division,
              col.olt,
              col.pon,
              col.onu,
              col.vendor,
              col.customerId,
              col.customerName,
              col.mac,
              col.status,
              col.rx,
              col.open,
           ]
         : scope === 'olt'
           ? [
                col.pon,
                col.onu,
                col.customerId,
                col.customerName,
                col.status,
                col.temp,
                col.volt,
                col.bias,
                col.tx,
                col.rx,
                col.open,
             ]
           : [
                col.onu,
                col.customerId,
                col.customerName,
                col.mac,
                col.status,
                col.temp,
                col.volt,
                col.bias,
                col.tx,
                col.rx,
                col.open,
             ];

   const statusValue = filters.status ?? (filters.down ? 'down' : undefined);
   const statusOptions = [
      { value: 'down', label: 'Not online (any)' },
      ...toOptions(ONU_STATUSES, (s) => LABELS.onuStatus[s]),
   ];

   return (
      <div className='flex flex-col gap-4'>
         <FilterBar actions={<ExportButton kind='onus' query={query} extra={{ oltId, ponPortId }} />}>
            <FilterSelect
               label='Status'
               value={statusValue}
               options={statusOptions}
               onChange={(v) =>
                  setFilters(
                     v === 'down' ? { down: true, status: undefined } : { status: v, down: undefined },
                  )
               }
            />
            {scope === 'network' && (
               <>
                  <FilterSelect
                     label='ONU type'
                     value={filters.type}
                     options={toOptions(ONU_TYPES)}
                     onChange={(type) => setFilters({ type })}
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
               </>
            )}
            <SearchInput
               value={filters.search}
               onChange={(search) => setFilters({ search })}
               placeholder={
                  scope === 'network' ? 'Customer, MAC, OLT name or IP' : 'Customer ID, name or MAC'
               }
            />
         </FilterBar>
         <DataTable
            rows={list.data?.rows}
            columns={columns}
            rowKey={(r) => r.id}
            loading={list.isPending}
            fetching={list.isFetching}
            empty='No ONUs match these filters.'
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
