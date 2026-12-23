import { fetchRequestHandler } from '@trpc/server/adapters/fetch';
import type { NextRequest } from 'next/server';
import { appRouter } from '@/server/api/root';
import { createTRPCContext } from '@/server/api/trpc';

// Live updates stream over SSE from this route. Vercel Hobby allows 60 s per function call, and
// each SSE stream ends after 50 s (`sse.maxDurationMs`), then the client reconnects.
export const maxDuration = 60;
export const dynamic = 'force-dynamic';

const handler = (req: NextRequest) =>
   fetchRequestHandler({
      endpoint: '/api/trpc',
      req,
      router: appRouter,
      createContext: () => createTRPCContext({ headers: req.headers }),
      onError:
         process.env.NODE_ENV === 'development'
            ? ({ path, error }) => console.error(`❌ tRPC failed on ${path ?? '<no-path>'}: ${error.message}`)
            : undefined,
   });

export { handler as GET, handler as POST };
