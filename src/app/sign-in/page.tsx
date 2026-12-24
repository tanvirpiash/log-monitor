import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Suspense } from 'react';
import { LogoMark } from '@/components/brand/logo-mark';
import { getSession } from '@/lib/session';
import { demoEnabled } from '@/server/demo';
import { SignInForm } from './_components/SignInForm';

export const metadata: Metadata = { title: 'Sign in' };

/** What the console watches, shown as a legend on the cover. */
const LEGEND = [
   { tone: 'bg-success', label: 'Online' },
   { tone: 'bg-warning', label: 'Degraded signal' },
   { tone: 'bg-destructive animate-blink', label: 'Down / LOS' },
] as const;

export default async function SignInPage() {
   if (await getSession()) redirect('/');

   return (
      <section className='dark grid min-h-dvh grid-cols-1 bg-background text-foreground lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]'>
         {/* Console cover: blueprint grid, mark, one line of purpose and a status legend. */}
         <div className='console-grid relative hidden flex-col justify-between overflow-hidden border-r bg-sidebar p-12 lg:flex xl:p-16'>
            <p className='eyebrow flex items-center gap-2'>
               <span aria-hidden className='size-1.5 rounded-sm bg-brand-accent' />
               Network operations centre
            </p>
            <div className='flex flex-col gap-7'>
               <div className='flex items-center gap-3.5'>
                  <LogoMark className='size-12 text-foreground' />
                  <span className='text-4xl font-semibold tracking-tight'>Log Monitor</span>
               </div>
               <p className='max-w-lg text-xl leading-relaxed text-muted-foreground'>
                  Every OLT, PON port and customer ONU, live. Outages and weak signals surface{' '}
                  <span className='text-foreground'>the moment they happen</span>, without a refresh.
               </p>
               <ul className='flex flex-wrap gap-x-6 gap-y-2 font-mono text-xs text-muted-foreground'>
                  {LEGEND.map((l) => (
                     <li key={l.label} className='flex items-center gap-2'>
                        <span aria-hidden className={`size-2 rounded-full ${l.tone}`} />
                        {l.label}
                     </li>
                  ))}
               </ul>
            </div>
            <p className='eyebrow border-t pt-5'>OLT · PON · ONU · Alarms · Live over SSE</p>
         </div>
         <div className='flex items-center justify-center px-4 py-10 md:px-12'>
            <div className='w-full max-w-sm'>
               <div className='mb-10 flex items-center gap-3 lg:hidden'>
                  <LogoMark className='size-9 text-foreground' />
                  <span className='text-xl font-semibold'>Log Monitor</span>
               </div>
               <div className='mb-8 flex flex-col gap-1.5'>
                  <p className='eyebrow flex items-center gap-2'>
                     <span aria-hidden className='size-1.5 rounded-sm bg-brand-accent' />
                     Operator sign-in
                  </p>
                  <h1 className='text-2xl font-semibold'>Log in</h1>
                  <p className='text-sm text-muted-foreground'>Contact your administrator for an account.</p>
               </div>
               <Suspense>
                  <SignInForm demoEnabled={demoEnabled()} />
               </Suspense>
            </div>
         </div>
      </section>
   );
}
