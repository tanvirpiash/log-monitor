import type { LucideIcon } from 'lucide-react';
import Link from 'next/link';
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { cn } from '@/lib/utils';

/**
 * shadcn `Card` in the field-journal style: mono eyebrow label, serif title, optional action /
 * icon chip, and a terracotta rule along the bottom edge.
 */
export function SectionCard({
   label,
   title,
   description,
   icon: Icon,
   action,
   accent = false,
   className,
   contentClassName,
   children,
}: {
   label: string;
   title?: React.ReactNode;
   description?: React.ReactNode;
   icon?: LucideIcon;
   action?: React.ReactNode;
   accent?: boolean;
   className?: string;
   contentClassName?: string;
   children?: React.ReactNode;
}) {
   return (
      <Card
         className={cn(
            'relative gap-4 py-5 ring-border md:py-6 [--card-spacing:--spacing(5)] md:[--card-spacing:--spacing(6)]',
            className,
         )}
      >
         <CardHeader>
            <p className='eyebrow'>{label}</p>
            {title && (
               <CardTitle className='font-display text-lg leading-tight font-semibold'>{title}</CardTitle>
            )}
            {description && <CardDescription>{description}</CardDescription>}
            {(action || Icon) && (
               <CardAction>
                  {action ??
                     (Icon && (
                        <span className='flex size-9 items-center justify-center rounded-lg bg-accent text-accent-foreground'>
                           <Icon className='size-4' />
                        </span>
                     ))}
               </CardAction>
            )}
         </CardHeader>
         {children !== undefined && <CardContent className={contentClassName}>{children}</CardContent>}
         {accent && (
            <span aria-hidden className='absolute inset-x-6 bottom-0 h-0.5 rounded-full bg-brand-accent/60' />
         )}
      </Card>
   );
}

/** Big serif figure. */
export function Figure({ children, className }: { children: React.ReactNode; className?: string }) {
   return (
      <span
         className={cn(
            'font-display text-5xl leading-none font-medium tracking-tight tabular-nums',
            className,
         )}
      >
         {children}
      </span>
   );
}

const FIGURE_TONE = {
   default: 'text-foreground',
   danger: 'text-destructive',
   success: 'text-success',
   info: 'text-info',
};

/** Stat card: label, big figure, note; the whole card is a link when `href` is set. */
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
   tone?: keyof typeof FIGURE_TONE;
}) {
   const card = (
      <SectionCard
         label={label}
         icon={icon}
         accent
         className={cn(
            'h-full',
            href && 'transition-colors group-hover/stat:bg-accent/40 group-hover/stat:ring-primary/40',
         )}
      >
         <Figure className={FIGURE_TONE[tone]}>{value === undefined ? '–' : value.toLocaleString()}</Figure>
         {note && <p className='mt-2 text-sm text-muted-foreground'>{note}</p>}
      </SectionCard>
   );
   return href ? (
      <Link
         href={href}
         className='group/stat block rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-ring'
      >
         {card}
      </Link>
   ) : (
      card
   );
}

/** "Label ........ 12" row inside a card, optionally a link. */
export function CountRow({
   label,
   value,
   href,
}: {
   label: string;
   value: number | undefined;
   href?: string;
}) {
   const inner = (
      <>
         <span className='flex items-center gap-2.5'>
            <span aria-hidden className='h-4 w-1 rounded-full bg-destructive/70' />
            {label}
         </span>
         <span className='font-display text-xl font-medium tabular-nums'>
            {value === undefined ? '–' : value.toLocaleString()}
         </span>
      </>
   );
   const className = 'flex items-center justify-between gap-3 rounded-md px-2 py-2 text-sm';
   return href ? (
      <Link href={href} className={cn(className, 'transition-colors hover:bg-accent/60')}>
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
   tone?: keyof typeof FIGURE_TONE;
}) {
   return (
      <SectionCard label={label} accent>
         <Figure className={cn('text-3xl', FIGURE_TONE[tone])}>{value ?? '–'}</Figure>
      </SectionCard>
   );
}
