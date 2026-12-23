import { eq } from 'drizzle-orm';
import { AppShell } from '@/components/layout/AppShell';
import { LiveProvider } from '@/components/live/live-provider';
import { requireSession } from '@/lib/session';
import { db } from '@/server/db';
import { simulatorState } from '@/server/db/schema';

export default async function SignedInLayout({ children }: { children: React.ReactNode }) {
   const session = await requireSession();
   const [state] = await db.select().from(simulatorState).where(eq(simulatorState.id, 1));
   const user = { name: session.user.name, email: session.user.email, role: session.user.role ?? 'user' };

   return (
      <LiveProvider initialUpdatedAt={state?.lastTickAt ?? null}>
         <AppShell user={user}>{children}</AppShell>
      </LiveProvider>
   );
}
