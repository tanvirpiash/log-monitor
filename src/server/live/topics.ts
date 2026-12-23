/**
 * Live-update topics. Every write that changes what a screen shows records the topics it touched in
 * the `live_event` feed; the `live.events` subscription streams them to browsers over SSE, and the
 * client invalidates only the queries that depend on those topics (see `useLiveUpdates`).
 *
 * Topics are deliberately coarse and tiny: the feed says WHAT changed, never the data itself, so a
 * burst of thousands of ONU status changes is still one small message per tick.
 */
export const LIVE_TOPICS = ['olt', 'pon', 'onu', 'alarm', 'log', 'metric'] as const;
export type LiveTopic = (typeof LIVE_TOPICS)[number];

/** One message on the SSE stream: the topics and OLTs that changed since the previous message. */
export type LiveMessage = {
   topics: LiveTopic[];
   /** OLTs whose PONs / ONUs / metrics changed. Empty when the change isn't OLT-specific. */
   oltIds: number[];
   /** True when the client missed more history than the feed keeps: refetch everything on screen. */
   resync: boolean;
   /** Server time of the newest change in this message. */
   at: Date;
};
