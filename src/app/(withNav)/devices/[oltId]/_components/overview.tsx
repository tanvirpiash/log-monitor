'use client';

import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { SEVERITY_TONE } from '@/components/network/badges';
import { Field, SectionCard, StatCard } from '@/components/network/cards';
import { LoadChart, TemperatureChart } from '@/components/network/charts';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { LABELS } from '@/lib/filters';
import { celsius, percent } from '@/lib/network';
import { cn } from '@/lib/utils';
import { useTRPC } from '@/trpc/react';

const WINDOWS = [
   { value: '1h', label: 'Last hour' },
   { value: '6h', label: 'Last 6 hours' },
   { value: '24h', label: 'Last 24 hours' },
   { value: '48h', label: 'Last 48 hours' },
] as const;
type Window = (typeof WINDOWS)[number]['value'];

/** OLT temperature thresholds (server/sim/thresholds.ts) drawn on the chart. */
const OLT_TEMP = { warning: 60, critical: 70 };

export function OltInfo({ oltId }: { oltId: number }) {
   const trpc = useTRPC();
   const { data: o } = useQuery(trpc.olt.byId.queryOptions({ id: oltId }));
   return (
      <div className='flex flex-col gap-4'>
         <SectionCard label='OLT overview'>
            <dl className='grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-4 xl:grid-cols-8'>
               <Field label='OLT name'>{o?.name ?? '–'}</Field>
               <Field label='Sys name'>{o?.sysName ?? '–'}</Field>
               <Field label='Model'>{o?.model ?? '–'}</Field>
               <Field label='Vendor'>{o?.vendor ?? '–'}</Field>
               <Field label='IP'>
                  <span className='font-mono'>{o?.ip ?? '–'}</span>
               </Field>
               <Field label='MAC'>
                  <span className='font-mono'>{o?.mac ?? '–'}</span>
               </Field>
               <Field label='CPU / memory'>
                  {o ? `${percent(o.cpuLoad)} / ${percent(o.memoryLoad)}` : '–'}
               </Field>
               <Field label='Temperature'>{o ? celsius(o.temperature) : '–'}</Field>
            </dl>
         </SectionCard>
         <div className='grid gap-4 sm:grid-cols-2 lg:grid-cols-4'>
            <StatCard label='Total ports' value={o?.ports.total} />
            <StatCard label='Active ports' value={o?.ports.active} tone='success' />
            <StatCard label='Inactive ports' value={o?.ports.inactive} tone='danger' note='Down right now' />
            <StatCard label='Unused ports' value={o?.ports.unused} note='No ONU connected' />
         </div>
      </div>
   );
}

export function OltCharts({ oltId }: { oltId: number }) {
   const trpc = useTRPC();
   const [window, setWindow] = useState<Window>('6h');
   const metrics = useQuery(trpc.olt.metrics.queryOptions({ id: oltId, window }));
   const picker = (
      <ToggleGroup
         variant='outline'
         size='sm'
         value={[window]}
         onValueChange={(v: string[]) => v[0] && setWindow(v[0] as Window)}
         aria-label='Chart period'
      >
         {WINDOWS.map((w) => (
            <ToggleGroupItem key={w.value} value={w.value} aria-label={w.label}>
               {w.value}
            </ToggleGroupItem>
         ))}
      </ToggleGroup>
   );
   return (
      <div className='grid gap-4 xl:grid-cols-2'>
         <SectionCard label='Utilisation' title='CPU and memory' action={picker}>
            <LoadChart data={metrics.data} loading={metrics.isPending} />
         </SectionCard>
         <SectionCard
            label='Health'
            title='OLT temperature'
            description={`Warning at ${OLT_TEMP.warning} °C, critical at ${OLT_TEMP.critical} °C`}
         >
            <TemperatureChart data={metrics.data} loading={metrics.isPending} {...OLT_TEMP} />
         </SectionCard>
      </div>
   );
}

const DOT = { danger: 'bg-destructive', warning: 'bg-warning', info: 'bg-info' } as const;

export function PortIssues({ oltId }: { oltId: number }) {
   const trpc = useTRPC();
   const { data } = useQuery(trpc.olt.portIssues.queryOptions({ id: oltId }));
   return (
      <SectionCard label='Port issues' title='Active alarms on ports and ONUs' className='h-full'>
         <div className='flex flex-wrap gap-2'>
            {(['critical', 'warning', 'minor'] as const).map((s) => (
               <span key={s} className='inline-flex items-center gap-2 rounded-full border px-3 py-1 text-sm'>
                  <span className={cn('size-2 rounded-full', DOT[SEVERITY_TONE[s]])} />
                  <span className='font-semibold tabular-nums'>{data?.[s] ?? '–'}</span> {LABELS.severity[s]}
               </span>
            ))}
         </div>
         <ul className='mt-4 flex flex-col divide-y'>
            {data?.items.length === 0 && (
               <li className='py-6 text-center text-sm text-muted-foreground'>No port issues. All clear.</li>
            )}
            {data?.items.map((i) => (
               <li
                  key={`${i.severity}-${i.code}`}
                  className='flex items-center justify-between gap-3 py-2.5 text-sm'
               >
                  <span className='flex items-center gap-2.5'>
                     <span className={cn('size-2 shrink-0 rounded-full', DOT[SEVERITY_TONE[i.severity]])} />
                     <span>
                        {i.label}
                        <span className='ml-2 text-xs text-muted-foreground'>
                           {LABELS.severity[i.severity]}
                        </span>
                     </span>
                  </span>
                  <span className='text-xs text-muted-foreground tabular-nums'>
                     <span className='font-semibold text-foreground'>{i.ports}</span>{' '}
                     {i.ports === 1 ? 'port' : 'ports'} · {i.alarms.toLocaleString()}{' '}
                     {i.alarms === 1 ? 'alarm' : 'alarms'}
                  </span>
               </li>
            ))}
         </ul>
      </SectionCard>
   );
}
