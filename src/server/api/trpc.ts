import { initTRPC, TRPCError } from '@trpc/server';
import superjson from 'superjson';
import { ZodError, z } from 'zod';
import { auth } from '@/lib/auth';
import { db } from '@/server/db';

export async function createTRPCContext(opts: { headers: Headers }) {
   const session = await auth.api.getSession({ headers: opts.headers });
   return { db, session, headers: opts.headers };
}

export type Context = Awaited<ReturnType<typeof createTRPCContext>>;

const t = initTRPC.context<Context>().create({
   transformer: superjson,
   /**
    * Server-Sent Events for subscriptions (live updates). Serverless functions can't hold a stream
    * forever, so each stream ends after `maxDurationMs` and the client reconnects with the last
    * event id it saw (`tracked()`), so no update is lost in between. Pings keep proxies from
    * closing an idle stream; the client reconnects if it hears nothing for 30 s.
    */
   sse: {
      // Under the 60 s function limit of Vercel Hobby (a stream must end before its function does).
      maxDurationMs: 50_000,
      ping: { enabled: true, intervalMs: 10_000 },
      client: { reconnectAfterInactivityMs: 30_000 },
   },
   errorFormatter({ shape, error }) {
      return {
         ...shape,
         data: {
            ...shape.data,
            zodError: error.cause instanceof ZodError ? z.flattenError(error.cause) : null,
         },
      };
   },
});

export const createCallerFactory = t.createCallerFactory;
export const createTRPCRouter = t.router;

export const publicProcedure = t.procedure;

/** Requires a signed-in (and not banned) user; narrows `ctx.session`. */
export const protectedProcedure = t.procedure.use(({ ctx, next }) => {
   if (!ctx.session) throw new TRPCError({ code: 'UNAUTHORIZED' });
   return next({ ctx: { ...ctx, session: ctx.session, user: ctx.session.user } });
});

/** Requires the `admin` role (Better Auth admin plugin). */
export const adminProcedure = protectedProcedure.use(({ ctx, next }) => {
   if (ctx.user.role !== 'admin') {
      throw new TRPCError({ code: 'FORBIDDEN', message: 'Admin access required' });
   }
   return next();
});

/** Common zod helpers. */
export const idInput = z.object({ id: z.coerce.number().int().positive() });
/**
 * Form-friendly optional id: '' / null -> null (clear), '12' -> 12.
 * An omitted key stays `undefined` so partial updates don't touch it.
 */
export const optionalId = z
   .union([z.coerce.number().int().positive(), z.literal(''), z.null()])
   .optional()
   .transform((v) => (v === undefined ? undefined : typeof v === 'number' ? v : null));

/** Optional text: trimmed; '' / null -> null (clear); omitted stays `undefined`. */
export const optionalText = z
   .string()
   .trim()
   .nullish()
   .transform((v) => (v === undefined ? undefined : v || null));
