import { cn } from '@/lib/utils';

/**
 * Log Monitor mark: a cyan OLT hub splitting fibre to three ONUs, one of them down (red). It is
 * the app in one glyph: a network, and the fault you are here to spot.
 *
 * Lines and healthy nodes use `currentColor`, so the mark sits on any surface; `tile` puts it on
 * the console-black rounded square used for the app icon (the static icon files use the same
 * geometry: public/logo*.svg, src/app/icon.svg).
 */
export function LogoMark({ className, tile = false }: { className?: string; tile?: boolean }) {
   const ink = tile ? '#E6EDF3' : 'currentColor';
   return (
      <svg viewBox='0 0 32 32' fill='none' aria-hidden className={cn('shrink-0', className)}>
         {tile && <rect width='32' height='32' rx='8' fill='#07090D' />}
         <g stroke={ink} strokeWidth='2.4' strokeLinecap='round'>
            <path d='M10 16 22.5 8.5' />
            <path d='M10 16h13.5' />
            <path d='M10 16 22.5 23.5' opacity='0.55' />
         </g>
         <circle cx='23' cy='8.5' r='2.6' fill={ink} />
         <circle cx='24' cy='16' r='2.6' fill={ink} />
         <circle cx='23' cy='23.5' r='2.6' fill='#FF5C5C' />
         <circle cx='10' cy='16' r='4' fill='#22D3EE' />
      </svg>
   );
}
