/**
 * Demo reset: wipes every table (users, sessions, network, history) and reloads the default demo
 * data from `seed.ts` (accounts + a fresh simulated network). Used by the nightly Vercel Cron job
 * (`/api/cron/reset-demo`, see vercel.json) and runnable by hand:
 *
 *   bun run db:reset
 */
import { getTableName, is, sql } from 'drizzle-orm';
import { PgTable } from 'drizzle-orm/pg-core';
import { closeDb, db } from './index';
import * as schema from './schema';
import { seed } from './seed';

export { demoEnabled as demoResetEnabled } from '../demo';

/** Every table in the app schema (auth + app), so new tables are reset automatically. */
function allTables() {
   return Object.values(schema as Record<string, unknown>)
      .filter((value): value is PgTable => is(value, PgTable))
      .map((table) => getTableName(table));
}

export async function resetDatabase() {
   const started = Date.now();
   const tables = allTables();
   const list = sql.join(
      tables.map((name) => sql.identifier(name)),
      sql`, `,
   );

   // 1. Wipe everything and restart ids.
   await db.execute(sql`truncate table ${list} restart identity cascade`);

   // 2. Reload the default demo data set.
   await seed({ quiet: true });

   return { tables: tables.length, ms: Date.now() - started };
}

if (import.meta.main) {
   resetDatabase()
      .then((r) => console.log(`✅ Reset ${r.tables} tables and reseeded in ${r.ms} ms`))
      .finally(closeDb)
      .then(() => process.exit(0))
      .catch((err: unknown) => {
         console.error('❌ Reset failed', err);
         process.exit(1);
      });
}
