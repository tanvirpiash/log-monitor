'use client';

/*
 * Charts with TanStack Charts (@tanstack/charts). Definitions are memoized against their data, as
 * the React adapter expects; colours come from theme CSS variables (see `.ts-chart-host` in
 * globals.css), so a light/dark switch needs no rebuild.
 */
import { areaY, barX, barY, colorLegend, defineChart, lineY, ruleY, stack } from '@tanstack/charts';
import { Chart } from '@tanstack/charts/react';
import { scaleBand } from '@tanstack/charts/scales/band';
import { scaleLinear } from '@tanstack/charts/scales/linear';
import { scaleOrdinal } from '@tanstack/charts/scales/ordinal';
import { scaleUtc } from '@tanstack/charts/scales/time';
import { tooltip } from '@tanstack/charts/tooltip';
import { useMemo } from 'react';
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from '@/components/ui/empty';
import { Skeleton } from '@/components/ui/skeleton';
import { titleCase } from '@/lib/filters';

const time = (d: Date | number) =>
   new Date(d).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

/** Shared axis styling: no tick stubs, no baseline, light grid. */
const quietAxis = { ticks: { size: 0 }, line: false } as const;

function ChartFrame({
   height,
   loading,
   empty,
   children,
}: {
   height: number;
   loading: boolean;
   empty: boolean;
   children: React.ReactNode;
}) {
   if (loading) return <Skeleton style={{ height }} className='w-full' />;
   if (empty) {
      return (
         <Empty style={{ height }} className='border border-dashed'>
            <EmptyHeader>
               <EmptyTitle>No data yet</EmptyTitle>
               <EmptyDescription>Readings appear here as the network reports them.</EmptyDescription>
            </EmptyHeader>
         </Empty>
      );
   }
   return <div className='w-full'>{children}</div>;
}

/** Readings are null where the OLT was unreachable: the lines break there. */
type MetricPoint = {
   at: Date;
   temperature: number | null;
   cpuLoad: number | null;
   memoryLoad: number | null;
};

/** CPU and memory load over time (two lines, shared tooltip per timestamp). */
export function LoadChart({ data, loading }: { data: MetricPoint[] | undefined; loading: boolean }) {
   const definition = useMemo(() => {
      const rows = (data ?? []).flatMap((p) => [
         { at: p.at, series: 'CPU load', value: p.cpuLoad },
         { at: p.at, series: 'Memory load', value: p.memoryLoad },
      ]);
      return defineChart({
         marks: [lineY(rows, { x: 'at', y: 'value', z: 'series', color: 'series', strokeWidth: 2 })],
         scales: {
            x: { scale: scaleUtc, axis: { ...quietAxis, ticks: { size: 0, count: 6, format: time } } },
            y: {
               scale: scaleLinear,
               domain: [0, 100],
               grid: true,
               axis: { ...quietAxis, ticks: { size: 0, format: (v: number) => `${v}%` } },
            },
         },
         color: {
            scale: scaleOrdinal<string, string>()
               .domain(['CPU load', 'Memory load'])
               .range(['var(--chart-1)', 'var(--chart-2)']),
            legend: colorLegend({ placement: 'bottom' }),
         },
         focus: 'group-x',
         tooltip,
      });
   }, [data]);

   return (
      <ChartFrame height={260} loading={loading} empty={!data?.length}>
         <Chart
            definition={definition}
            height={260}
            initialWidth={640}
            ariaLabel='OLT CPU and memory load over time'
         />
      </ChartFrame>
   );
}

/** Temperature over time with the warning / critical thresholds drawn as rules. */
export function TemperatureChart({
   data,
   loading,
   warning,
   critical,
}: {
   data: MetricPoint[] | undefined;
   loading: boolean;
   warning: number;
   critical: number;
}) {
   const definition = useMemo(() => {
      const rows = data ?? [];
      return defineChart({
         marks: [
            areaY(rows, {
               x: 'at',
               y2: 'temperature',
               y1: 20,
               fill: 'var(--chart-3)',
               fillOpacity: 0.16,
            }),
            lineY(rows, { x: 'at', y: 'temperature', stroke: 'var(--chart-3)', strokeWidth: 2 }),
            ruleY([warning], {
               stroke: 'var(--warning)',
               strokeOpacity: 0.9,
               strokeWidth: 1.5,
               strokeDasharray: '5 4',
            }),
            ruleY([critical], {
               stroke: 'var(--destructive)',
               strokeOpacity: 0.9,
               strokeWidth: 1.5,
               strokeDasharray: '5 4',
            }),
         ],
         scales: {
            x: { scale: scaleUtc, axis: { ...quietAxis, ticks: { size: 0, count: 6, format: time } } },
            y: {
               scale: scaleLinear,
               domain: [20, 80],
               grid: true,
               axis: { ...quietAxis, ticks: { size: 0, format: (v: number) => `${v}°` } },
            },
         },
         focus: 'nearest-x',
         tooltip,
      });
   }, [data, warning, critical]);

   return (
      <ChartFrame height={260} loading={loading} empty={!data?.length}>
         <Chart
            definition={definition}
            height={260}
            initialWidth={640}
            ariaLabel='OLT temperature over time'
         />
      </ChartFrame>
   );
}

/** ONUs not online per division (Customer Status). */
export function ZoneDownChart({
   data,
   loading,
}: {
   data: { zone: string; count: number }[] | undefined;
   loading: boolean;
}) {
   const definition = useMemo(() => {
      const rows = (data ?? []).map((d) => ({ division: titleCase(d.zone), count: d.count }));
      return defineChart({
         marks: [
            barY(rows, {
               x: 'division',
               y: 'count',
               fill: 'var(--destructive)',
               radius: { end: 4 },
               maxThickness: 44,
            }),
         ],
         scales: {
            x: { scale: () => scaleBand<string>().padding(0.3), axis: quietAxis },
            y: { scale: scaleLinear, nice: true, grid: true, axis: quietAxis },
         },
         tooltip,
      });
   }, [data]);

   return (
      <ChartFrame height={280} loading={loading} empty={!data?.length}>
         <Chart definition={definition} height={280} initialWidth={640} ariaLabel='ONUs down per division' />
      </ChartFrame>
   );
}

const SEVERITY_ORDER = ['Critical', 'Warning', 'Minor'] as const;

/** Active alarms per division, stacked by severity (horizontal bars). */
export function ZoneAlarmChart({
   data,
   loading,
}: {
   data: { zone: string; critical: number; warning: number; minor: number }[] | undefined;
   loading: boolean;
}) {
   const definition = useMemo(() => {
      const rows = (data ?? []).flatMap((d) => [
         { division: titleCase(d.zone), severity: 'Critical', count: d.critical },
         { division: titleCase(d.zone), severity: 'Warning', count: d.warning },
         { division: titleCase(d.zone), severity: 'Minor', count: d.minor },
      ]);
      return defineChart({
         marks: [
            barX(rows, {
               x: 'count',
               y: 'division',
               z: 'severity',
               color: 'severity',
               layout: stack({ order: [...SEVERITY_ORDER] }),
               radius: { end: 4 },
            }),
         ],
         scales: {
            x: { scale: scaleLinear, nice: true, grid: true, axis: quietAxis },
            y: { scale: () => scaleBand<string>().padding(0.28), axis: quietAxis },
         },
         color: {
            scale: scaleOrdinal<string, string>()
               .domain([...SEVERITY_ORDER])
               .range(['var(--destructive)', 'var(--warning)', 'var(--info)']),
            legend: colorLegend({ placement: 'bottom' }),
         },
         tooltip,
      });
   }, [data]);

   return (
      <ChartFrame height={300} loading={loading} empty={!data?.length}>
         <Chart
            definition={definition}
            height={300}
            initialWidth={640}
            ariaLabel='Active alarms per division by severity'
         />
      </ChartFrame>
   );
}

/**
 * Tiny trend line for stat cards (no axes, no tooltip). Fed by `useSeries`, i.e. the values this
 * browser has seen since the page opened (one point each time the value changes).
 */
export function Sparkline({
   values,
   color = 'var(--brand-accent)',
   className,
}: {
   values: number[];
   color?: string;
   className?: string;
}) {
   const definition = useMemo(() => {
      const rows = values.map((value, i) => ({ i, value }));
      const min = Math.min(...values);
      const max = Math.max(...values);
      const pad = max === min ? 1 : (max - min) * 0.15;
      return defineChart({
         marks: [
            areaY(rows, { x: 'i', y2: 'value', y1: min - pad, fill: color, fillOpacity: 0.12 }),
            lineY(rows, { x: 'i', y: 'value', stroke: color, strokeWidth: 1.75 }),
         ],
         scales: {
            x: { scale: scaleLinear, domain: [0, Math.max(1, values.length - 1)], axis: false },
            y: { scale: scaleLinear, domain: [min - pad, max + pad], axis: false },
         },
         margin: 0,
      });
   }, [values, color]);

   if (values.length < 2) return <div className={className} />;
   return (
      <div className={className}>
         <Chart definition={definition} height={36} initialWidth={160} ariaLabel='Recent trend' />
      </div>
   );
}
