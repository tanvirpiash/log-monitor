import 'server-only';
import { asc, desc, gt, lt, max, min } from 'drizzle-orm';
import type { Db } from '@/server/db';
import { db } from '@/server/db';
import { liveEvent } from '@/server/db/schema';
import type { LiveMessage, LiveTopic } from './topics';

/** Anything that can run queries: the db itself or a transaction. */
type Executor = Pick<Db, 'insert'>;

/** Records that `topics` changed (optionally for specific OLTs). Call inside the writing transaction. */
export async function publish(tx: Executor, topics: Iterable<LiveTopic>, oltIds: Iterable<number> = []) {
   const t = [...new Set(topics)];
   if (t.length === 0) return;
   await tx.insert(liveEvent).values({ topics: t, oltIds: [...new Set(oltIds)] });
}

/** Id of the newest feed entry (0 when empty). New subscribers start from here. */
export async function latestEventId() {
   const [row] = await db.select({ id: max(liveEvent.id) }).from(liveEvent);
   return row?.id ?? 0;
}

/**
 * Collects every feed entry after `cursor` into one message. Returns null when nothing changed.
 * If the entries the client needs were already pruned, the message asks it to resync.
 */
export async function readSince(cursor: number): Promise<{ cursor: number; message: LiveMessage } | null> {
   const rows = await db
      .select()
      .from(liveEvent)
      .where(gt(liveEvent.id, cursor))
      .orderBy(asc(liveEvent.id))
      .limit(1000);
   const last = rows.at(-1);
   if (!last) return null;

   let resync = false;
   if (cursor > 0) {
      const [oldest] = await db.select({ id: min(liveEvent.id) }).from(liveEvent);
      resync = (oldest?.id ?? 0) > cursor + 1;
   }

   const topics = new Set<LiveTopic>();
   const oltIds = new Set<number>();
   for (const row of rows) {
      for (const topic of row.topics) topics.add(topic as LiveTopic);
      for (const oltId of row.oltIds) oltIds.add(oltId);
   }
   return {
      cursor: last.id,
      message: { topics: [...topics], oltIds: [...oltIds], resync, at: last.createdAt },
   };
}

/** Keeps the feed small: it only has to cover a reconnect gap, not history. */
export async function pruneFeed(keep = 5000) {
   const [cutoff] = await db
      .select({ id: liveEvent.id })
      .from(liveEvent)
      .orderBy(desc(liveEvent.id))
      .offset(keep)
      .limit(1);
   if (cutoff) await db.delete(liveEvent).where(lt(liveEvent.id, cutoff.id));
}
