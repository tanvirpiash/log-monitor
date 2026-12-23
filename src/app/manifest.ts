import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
   return {
      name: 'Log Monitor',
      short_name: 'Log Monitor',
      description: 'Live monitoring for OLTs, PON ports and customer ONUs',
      start_url: '/',
      display: 'standalone',
      background_color: '#0a0d12',
      theme_color: '#07090d',
      icons: [
         { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
         { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
         { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      ],
   };
}
