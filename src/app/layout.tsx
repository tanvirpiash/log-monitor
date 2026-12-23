import type { Metadata } from 'next';
import { Fraunces, Geist, Geist_Mono } from 'next/font/google';
import { themeScript } from '@/components/theme/theme-provider';
import { cn } from '@/lib/utils';
import './globals.css';
import { Providers } from './providers';

const geistSans = Geist({ subsets: ['latin'], variable: '--font-geist-sans' });
const geistMono = Geist_Mono({ subsets: ['latin'], variable: '--font-geist-mono' });
// Variable serif for titles (SOFT/WONK axes give it a hand-set, field-journal feel).
const fraunces = Fraunces({
   subsets: ['latin'],
   variable: '--font-fraunces',
   axes: ['SOFT', 'WONK', 'opsz'],
});

export const metadata: Metadata = {
   title: { default: 'Log Monitor', template: '%s · Log Monitor' },
   description: 'Live monitoring for OLTs, PON ports and customer ONUs',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
   return (
      <html lang='en' suppressHydrationWarning>
         <head>
            {/* Applies the saved / system theme before first paint (no flash). */}
            {/* oxlint-disable-next-line react/no-danger */}
            <script dangerouslySetInnerHTML={{ __html: themeScript }} />
         </head>
         <body
            className={cn(
               'bg-background font-sans text-foreground antialiased w-screen h-screen overflow-hidden',
               geistSans.variable,
               geistMono.variable,
               fraunces.variable,
            )}
         >
            <Providers>{children}</Providers>
         </body>
      </html>
   );
}
