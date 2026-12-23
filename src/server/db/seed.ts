/**
 * Seeds an EMPTY database with the demo accounts and the simulated network (OLTs, PON ports,
 * ONUs, a few days of history and matching alarms). Safe to re-run: it does nothing when users exist.
 *
 *   bun run db:seed
 */
import { hashPassword } from 'better-auth/crypto';
import { count } from 'drizzle-orm';
import { seedNetwork } from '../sim/network';
import { closeDb, db } from './index';
import * as s from './schema';

const id = () => crypto.randomUUID().replaceAll('-', '');

export async function createUser(u: {
   name: string;
   username: string;
   email: string;
   password: string;
   role?: 'admin' | 'user';
}) {
   const userId = id();
   await db.insert(s.user).values({
      id: userId,
      name: u.name,
      email: u.email,
      emailVerified: true,
      username: u.username.toLowerCase(),
      displayUsername: u.username,
      role: u.role ?? 'user',
   });
   await db.insert(s.account).values({
      id: id(),
      accountId: userId,
      providerId: 'credential',
      userId,
      password: await hashPassword(u.password),
      updatedAt: new Date(),
   });
   return userId;
}

/** Loads the simulated network when the network tables are empty. */
export async function seedNetworkIfEmpty({ quiet = false } = {}) {
   const [{ n } = { n: 0 }] = await db.select({ n: count() }).from(s.olt);
   if (n > 0) return null;
   const started = Date.now();
   const result = await seedNetwork(db);
   if (!quiet) {
      console.log(
         `🛰️  Network: ${result.olts} OLTs, ${result.ports} PON ports, ${result.onus} ONUs, ${result.logs} log rows (${Date.now() - started} ms)`,
      );
   }
   return result;
}

export async function seed({ quiet = false } = {}) {
   const [{ n } = { n: 0 }] = await db.select({ n: count() }).from(s.user);
   if (n > 0) {
      if (!quiet) console.log('ℹ️  Database already has users — skipping seed.');
      return false;
   }

   await createUser({
      name: 'System Admin',
      username: 'admin',
      email: 'admin@example.com',
      password: process.env.SEED_ADMIN_PASSWORD ?? 'admin12345',
      role: 'admin',
   });
   await createUser({
      name: 'NOC Engineer',
      username: 'noc',
      email: 'noc@example.com',
      password: process.env.SEED_USER_PASSWORD ?? 'password123',
   });
   await seedNetworkIfEmpty({ quiet });

   if (!quiet) console.log('✅ Seeded: admin / admin12345, noc / password123');
   return true;
}

if (import.meta.main) {
   seed()
      .finally(closeDb)
      .then(() => process.exit(0))
      .catch((err: unknown) => {
         console.error('❌ Seed failed', err);
         process.exit(1);
      });
}
