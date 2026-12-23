import type { Metadata } from 'next';
import Image from 'next/image';
import { redirect } from 'next/navigation';
import { Suspense } from 'react';
import { getSession } from '@/lib/session';
import { demoEnabled } from '@/server/demo';
import { SignInForm } from './_components/SignInForm';

export const metadata: Metadata = { title: 'Sign in' };

export default async function SignInPage() {
   if (await getSession()) redirect('/');

   return (
      <section className='grid min-h-svh grid-cols-1 bg-background lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]'>
         {/* Forest cover of the field journal: wordmark, illustration and a ruled colophon. */}
         <div className='relative hidden flex-col justify-between overflow-hidden bg-sidebar p-12 text-sidebar-foreground lg:flex xl:p-16'>
            <p className='eyebrow text-sidebar-muted-foreground'>Network operations</p>
            <div className='flex flex-col gap-8'>
               <div className='flex items-center gap-3'>
                  <Image src='/logo-white.svg' alt='' width={44} height={44} priority />
                  <span className='font-display text-3xl font-semibold tracking-tight'>Log Monitor</span>
               </div>
               <p className='max-w-md font-display text-2xl leading-snug text-sidebar-foreground/85'>
                  Every OLT, PON port and customer ONU on one live map: outages and weak signals show up the
                  moment they happen.
               </p>
            </div>
            <div className='flex items-center gap-4 border-t border-sidebar-border pt-5'>
               <span aria-hidden className='h-1 w-10 rounded-full bg-sidebar-primary' />
               <p className='eyebrow text-sidebar-muted-foreground'>OLT · PON · ONU · Alarms</p>
            </div>
         </div>
         <div className='flex items-center justify-center px-4 py-10 md:px-12'>
            <div className='w-full max-w-sm'>
               <div className='mb-10 flex items-center gap-3 lg:hidden'>
                  <Image src='/logo.svg' alt='' width={36} height={36} priority />
                  <span className='font-display text-xl font-semibold text-foreground'>Log Monitor</span>
               </div>
               <div className='mb-8 flex flex-col gap-1.5'>
                  <p className='eyebrow flex items-center gap-2'>
                     <span aria-hidden className='h-px w-5 bg-brand-accent' />
                     Welcome back
                  </p>
                  <h1 className='text-3xl font-semibold text-foreground'>Log in</h1>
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
