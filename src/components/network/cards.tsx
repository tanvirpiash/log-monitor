'use client';

import type { LucideIcon } from 'lucide-react';
import Link from 'next/link';
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { Sparkline } from './charts';
import { useSeries } from './use-series';

/** Status tones shared by cards, figures and sparklines. */
const TONE = {
   default: { text: 'text-foreground', strip: 'bg-border', line: 'var(--brand-accent)' },
   danger: { text: 'text-destructive', strip: 'bg-destructive', line: 'var(--destructive)' },
   success: { text: 'text-success', strip: 'bg-success', line: 'var(--success)' },
   warning: { text: 'text-warning', strip: 'bg-warning', line: 'var(--warning)' },
   info: { text: 'text-primary', strip: 'bg-primary', line: 'var(--brand-accent)' },
} as const;
export type Tone = keyof typeof TONE;

/**
 * shadcn `Card` in the console style: mono eyebrow label, compact sans title, optional action /
 * icon, and an optional status strip along the top edge.
 */
export function SectionCard({
   label,
   title,
   description,
   icon: Icon,
   action,
   tone,
   className,
   contentClassName,
   children,
}: {
   label: string;
   title?: React.ReactNode;
   description?: React.ReactNode;
   icon?: LucideIcon;
   action?: React.ReactNode;
   /** Colours the strip along the top edge. */
   tone?: Tone;
   className?: string;
   contentClassName?: string;
   children?: React.ReactNode;
}) {
   return (
      <Card
         className={cn(
            'relative gap-3 rounded-lg py-4 shadow-none ring-border [--card-spacing:--spacing(4)] md:[--card-spacing:--spacing(5)]',
            className,
         )}
      >
         {tone && <span aria-hidden className={cn('absolute inset-x-0 top-0 h-[2px]', TONE[tone].strip)} />}
         <CardHeader>
            <p className='eyebrow'>{label}</p>
            {title && <CardTitle className='text-base leading-tight font-semibold'>{title}</CardTitle>}
            {description && <CardDescription className='text-xs'>{description}</CardDescription>}
            {(action || Icon) && (
               <CardAction>
                  {action ??
                     (Icon && (
                        <span className='flex size-8 items-center justify-center rounded-md bg-muted text-muted-foreground'>
                           <Icon className='size-4' />
                        </span>
                     ))}
               </CardAction>
            )}
         </CardHeader>
         {children !== undefined && <CardContent className={contentClassName}>{children}</CardContent>}
      </Card>
   );
}

/** Big monospace figure. */
export function Figure({ children, className }: { children: React.ReactNode; className?: string }) {
   return (
      <span className={cn('data text-4xl leading-none font-semibold tracking-tight', className)}>
         {children}
      </span>
   );
}

/** Stat card: label, big figure, note and a live sparkline; the whole card links when `href` is set. */
export function StatCard({
   label,
   value,
   note,
   icon,
   href,
   tone = 'default',
}: {
   label: string;
   value: number | undefined;
   note?: React.ReactNode;
   icon?: LucideIcon;
   href?: string;
   tone?: Tone;
}) {
   const series = useSeries(value);
   const card = (
      <SectionCard
         label={label}
         icon={icon}
         tone={tone}
         className={cn('h-full', href && 'transition-colors group-hover/stat:ring-primary/50')}
      >
         <div className='flex items-end justify-between gap-3'>
            <Figure className={TONE[tone].text}>{value === undefined ? '–' : value.toLocaleString()}</Figure>
            <Sparkline values={series} color={TONE[tone].line} className='h-9 w-24 shrink-0' />
         </div>
         {note && <p className='mt-2 text-xs text-muted-foreground'>{note}</p>}
      </SectionCard>
   );
   return href ? (
      <Link
         href={href}
         className='group/stat block rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring'
      >
         {card}
      </Link>
   ) : (
      card
   );
}

/** "Label ........ 12" row inside a card, optionally a link. Non-zero counts are red. */
export function CountRow({
   label,
   value,
   href,
}: {
   label: string;
   value: number | undefined;
   href?: string;
}) {
   const hot = (value ?? 0) > 0;
   const inner = (
      <>
         <span className='flex items-center gap-2.5'>
            <span
               aria-hidden
               className={cn('size-1.5 rounded-full', hot ? 'bg-destructive' : 'bg-muted-foreground/40')}
            />
            {label}
         </span>
         <span
            className={cn('data text-lg font-semibold', hot ? 'text-destructive' : 'text-muted-foreground')}
         >
            {value === undefined ? '–' : value.toLocaleString()}
         </span>
      </>
   );
   const className = 'flex items-center justify-between gap-3 rounded-md px-2 py-1.5 text-sm';
   return href ? (
      <Link href={href} className={cn(className, 'transition-colors hover:bg-muted')}>
         {inner}
      </Link>
   ) : (
      <div className={className}>{inner}</div>
   );
}

/** Label / value pair for device info strips (inside a <dl>). */
export function Field({ label, children }: { label: string; children: React.ReactNode }) {
   return (
      <div className='flex min-w-0 flex-col gap-1'>
         <dt className='eyebrow'>{label}</dt>
         <dd className='truncate text-sm font-medium'>{children}</dd>
      </div>
   );
}

/** Card for one formatted reading ("3.42 dBm", "48.1 °C"). */
export function ReadingCard({
   label,
   value,
   tone = 'default',
}: {
   label: string;
   value: string | undefined;
   tone?: Tone;
}) {
   return (
      <SectionCard label={label} tone={tone === 'default' ? undefined : tone}>
         <Figure className={cn('text-2xl', TONE[tone].text)}>{value ?? '–'}</Figure>
      </SectionCard>
   );
}
