import { Badge } from '@/components/ui/badge';
import { LABELS } from '@/lib/filters';
import { cn } from '@/lib/utils';

type Tone = 'success' | 'danger' | 'warning' | 'muted' | 'info';

const TONES: Record<Tone, string> = {
   success: 'bg-success/12 text-success border-success/25',
   danger: 'bg-destructive/12 text-destructive border-destructive/25',
   warning: 'bg-warning/14 text-warning border-warning/30',
   info: 'bg-info/12 text-info border-info/25',
   muted: 'bg-muted text-muted-foreground border-border',
};

export function Pill({
   tone,
   children,
   dot = true,
}: {
   tone: Tone;
   children: React.ReactNode;
   dot?: boolean;
}) {
   return (
      <Badge
         variant='outline'
         className={cn('gap-1.5 rounded-md font-mono text-[0.7rem] tracking-tight', TONES[tone])}
      >
         {dot && (
            <span
               aria-hidden
               className={cn('size-1.5 rounded-full bg-current', tone === 'danger' && 'animate-blink')}
            />
         )}
         {children}
      </Badge>
   );
}

export function OltStatusBadge({ status }: { status: keyof typeof LABELS.oltStatus }) {
   return <Pill tone={status === 'online' ? 'success' : 'danger'}>{LABELS.oltStatus[status]}</Pill>;
}

export function PonStatusBadge({ status }: { status: keyof typeof LABELS.ponStatus }) {
   const tone = status === 'up' ? 'success' : status === 'down' ? 'danger' : 'muted';
   return <Pill tone={tone}>{LABELS.ponStatus[status]}</Pill>;
}

export function OnuStatusBadge({ status }: { status: keyof typeof LABELS.onuStatus }) {
   const tone =
      status === 'online'
         ? 'success'
         : status === 'los'
           ? 'danger'
           : status === 'offline'
             ? 'warning'
             : 'muted';
   return <Pill tone={tone}>{LABELS.onuStatus[status]}</Pill>;
}

export const SEVERITY_TONE = { critical: 'danger', warning: 'warning', minor: 'info' } as const;

export function SeverityBadge({ severity }: { severity: keyof typeof LABELS.severity }) {
   return <Pill tone={SEVERITY_TONE[severity]}>{LABELS.severity[severity]}</Pill>;
}

/** Count bubble: red when there is anything to look at, quiet when zero. */
export function CountBubble({ value, tone = 'danger' }: { value: number; tone?: Tone }) {
   return (
      <Badge
         variant='outline'
         className={cn(
            'min-w-8 justify-center rounded-md font-mono font-semibold tabular-nums',
            value > 0 ? TONES[tone] : TONES.muted,
         )}
      >
         {value.toLocaleString()}
      </Badge>
   );
}
