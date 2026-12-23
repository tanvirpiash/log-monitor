import type { Metadata, Viewport } from 'next';
import { Geist, JetBrains_Mono } from 'next/font/google';
import { themeScript } from '@/components/theme/theme-provider';
import { cn } from '@/lib/utils';
import './globals.css';
import { Providers } from './providers';

const geistSans = Geist({ subsets: ['latin'], variable: '--font-geist-sans' });
// Every reading, count, id and address is set in a monospace face (console style).
const jetbrainsMono = JetBrains_Mono({ subsets: ['latin'], variable: '--font-jetbrains-mono' });

const description =
   'Live monitoring for a fibre access network: every OLT, PON port and customer ONU, with alarms raised the moment something goes wrong.';

/** Absolute base for social-card URLs: the production domain on Vercel, localhost in dev. */
const siteUrl = process.env.VERCEL_PROJECT_PRODUCTION_URL
   ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
   : (process.env.BETTER_AUTH_URL ?? 'http://localhost:3000');

// Icons, the web manifest and the social card come from the file conventions in this folder:
// favicon.ico, icon.svg, apple-icon.png, manifest.ts, opengraph-image.png, twitter-image.png.
export const metadata: Metadata = {
   metadataBase: new URL(siteUrl),
   title: { default: 'Log Monitor', template: '%s · Log Monitor' },
   description,
   applicationName: 'Log Monitor',
   openGraph: {
      type: 'website',
      siteName: 'Log Monitor',
      title: 'Log Monitor',
      description,
      locale: 'en_US',
   },
   twitter: { card: 'summary_large_image', title: 'Log Monitor', description },
   appleWebApp: { title: 'Log Monitor', statusBarStyle: 'black-translucent' },
   formatDetection: { telephone: false },
};

/** Browser chrome colour: the console chrome is near-black in both themes. */
export const viewport: Viewport = {
   themeColor: [
      { media: '(prefers-color-scheme: light)', color: '#0d1117' },
      { media: '(prefers-color-scheme: dark)', color: '#07090d' },
   ],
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
               jetbrainsMono.variable,
            )}
         >
            <Providers>{children}</Providers>
         </body>
      </html>
   );
}
