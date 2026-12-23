<p align="center">
   <img src="public/icon-512.png" alt="Log Monitor icon" width="96" height="96" />
</p>

<h1 align="center">Log Monitor</h1>

Live monitoring for a fibre (GPON / EPON) access network: every OLT, its PON ports and the customer
ONUs behind them, with alarms raised and cleared automatically as readings change.

Next.js 16 · tRPC 11 (Server-Sent Events) · Better Auth · Drizzle ORM · Postgres (PGlite locally, Neon
on Vercel) · Tailwind CSS 4 · shadcn/ui on Base UI · TanStack Query · TanStack Charts · Bun

## Design

A **control-room** console, dark by default: graphite surfaces, one electric-cyan accent, and colour
reserved for status (green online, amber degraded, red down). Readings, ids and addresses are set in
JetBrains Mono. Navigation is a slim icon rail, tables are dense, rows flash when a live update changes
them, and stat cards draw a sparkline of the values seen while the page is open. Light mode keeps the
dark chrome. Tokens live in `src/app/globals.css`; the mark (an OLT splitting fibre to three ONUs, one
of them down) is `src/components/brand/logo-mark.tsx`.

## Run locally (no accounts needed)

```bash
bun install
cp .env.example .env.local   # set BETTER_AUTH_SECRET (openssl rand -base64 32)
bun run dev
```

With no `DATABASE_URL`, an embedded **PGlite** database is created in `./.pglite`, migrated and seeded on
first start: 25 OLTs across the 7 divisions, 400 PON ports, ~10,500 customer ONUs, a few days of
history and matching alarms. Sign in with **`admin` / `admin12345`** (or `noc` / `password123`), or use
**Try the demo** on the sign-in page.

PGlite allows one process per data directory: stop the dev server before running `db:*` scripts.
Delete `./.pglite` to start over.

## Pages

| Page            | What it shows                                                                                         |
| --------------- | ----------------------------------------------------------------------------------------------------- |
| Dashboard       | OLT down / up / total, PON and ONU issue counts, the OLT list                                         |
| Devices         | OLT list → OLT overview (info, port status, CPU / memory and temperature charts, port issues, ports)  |
|                 | → PON ports tab → PON details (readings, ONUs) → ONU details (readings, log history); ONUs tab        |
| PON ports       | Ports across every OLT (defaults to the ports that are down)                                          |
| Customer status | ONUs down by division and by vendor, every customer ONU with status and signal                        |
| Alarms          | Active alarms by device type and severity, alarms per division, outages, the alarm list (OLT/PON/ONU) |

Every list filters, sorts and paginates **on the database** and keeps its filters in the URL. **Excel**
exports the whole filtered list (all pages), streamed in batches.

## Live updates (Server-Sent Events, no polling)

The old app polled every widget on its own timer (20 s – 2 min). Now:

1. Writes that change what a screen shows record the **topics** they touched (`olt`, `pon`, `onu`,
   `alarm`, `log`, `metric`) in a small `live_event` feed, inside the same transaction.
2. `live.events` is a tRPC **subscription over SSE** (`httpSubscriptionLink`). One stream per browser
   tab sends one small message per change batch: _what_ changed, never the data itself.
3. The client invalidates only the queries that read those topics; React Query refetches just the
   ones on screen (one page each). Queries never refetch on a timer (`staleTime: Infinity`).
4. Each message is `tracked()` with its feed id. Streams end after 50 seconds (`sse.maxDurationMs`, so
   they fit the 60 s function limit of Vercel Hobby) and the client reconnects with `lastEventId`, receiving everything it
   missed. If the gap is older than the feed keeps, it gets a `resync` message and refetches all.

## Built for data that grows fast

- **Current state vs. history.** `olt`, `pon_port`, `onu` hold one row per device, updated in place.
  History (`alarm`, `onu_log`, `olt_metric`, `live_event`) is append-only.
- **Every read is bounded.** Lists use LIMIT/OFFSET with indexed filters; the ONU log uses **keyset
  pagination** (`id < cursor` on `(onu_id, id desc)`), so it costs the same at any size. The active
  alarm list reads a **partial index** (`where cleared_at is null`).
- **Charts are bucketed in SQL** (`date_bin` + `avg`): at most ~150 points per chart whatever the window.
- **Retention** (`src/server/sim/retention.ts`) deletes old history in bounded batches every 10 minutes:
  ONU logs 7 days, cleared alarms 7 days, OLT metrics 48 hours, the live feed its last 5,000 entries.
- **Exports stream**: rows are read 2,000 at a time into an ExcelJS stream writer (max 100,000 rows).

## The simulator

There is no real network behind the demo, so `src/server/sim` simulates one. A tick (every 5 s) makes
OLTs / PON ports / ONUs go down and recover, drifts signal and temperature readings, samples OLT
metrics every minute, syncs alarms and publishes one feed entry. Ticks run **only while someone has
the app open** (the SSE loop asks for one when due; a conditional `UPDATE` makes sure only one request
runs each tick), so an idle deployment does no work.

## Alarm thresholds

Defined in one place, `src/server/sim/thresholds.ts`:

| Device | Alarm                                     | Severity                   |
| ------ | ----------------------------------------- | -------------------------- |
| OLT    | Unreachable                               | Critical                   |
| OLT    | Temperature ≥ 60 °C / ≥ 70 °C             | Warning / Critical         |
| OLT    | CPU load ≥ 80% / ≥ 90%                    | Minor / Warning            |
| PON    | Port down                                 | Critical                   |
| PON    | Temperature ≥ 65 °C / ≥ 75 °C             | Warning / Critical         |
| PON    | Voltage ≥ 3.45 V / ≥ 3.6 V                | Minor / Warning            |
| PON    | Transmit power < 2 dBm                    | Minor                      |
| ONU    | Loss of signal / deregistered / power off | Critical / Warning / Minor |
| ONU    | Rx power < −27 dBm / < −30 dBm            | Warning / Critical         |
| ONU    | Tx power outside 0.5 – 5 dBm              | Minor                      |
| ONU    | Temperature ≥ 70 °C                       | Warning                    |

## Deploy to Vercel

1. Import the repo in Vercel (framework: Next.js; `vercel.json` sets Bun, the build and the `sin1` region).
2. Storage → **Neon** → create a database: adds `DATABASE_URL` / `DATABASE_URL_UNPOOLED`.
3. Environment variables: `BETTER_AUTH_SECRET` (`openssl rand -base64 32`), `CRON_SECRET` (any long
   random string). Optional: `DEMO_MODE=off` to hide the demo login.
4. Deploy. Every build runs `db:fresh` (`vercel-build`): migrates Neon, wipes every table and reloads
   the demo data, so each deployment starts from a clean database.
5. Vercel Cron calls `/api/cron/reset-demo` nightly at 00:00 Asia/Dhaka to reload the demo data.

For real use: set `DEMO_MODE=off` and create the first admin on an empty database with
`ADMIN_PASSWORD='…' bun run db:bootstrap` (loads the simulated network too).

## Scripts

| Script                | What it does                                              |
| --------------------- | --------------------------------------------------------- |
| `bun run dev`         | Dev server (PGlite is migrated + seeded on first start)   |
| `bun run build/start` | Production build / server                                 |
| `bun run typecheck`   | `next typegen` + `tsc --noEmit`                           |
| `bun run lint`        | oxlint (`lint:fix` to auto-fix)                           |
| `bun run format`      | oxfmt (`format:check` in CI)                              |
| `bun run db:generate` | SQL migration from `src/server/db/schema`                 |
| `bun run db:migrate`  | Apply migrations (Neon if `DATABASE_URL`, else PGlite)    |
| `bun run db:seed`     | Seed an empty database (accounts + network)               |
| `bun run db:reset`    | Wipe everything and reseed                                |
| `bun run db:fresh`    | Migrate, wipe everything and reseed (runs on every build) |
| `bun run db:studio`   | Drizzle Studio                                            |

## Layout

```
src/
  app/
    (withNav)/            signed-in pages: dashboard, devices/[oltId]/…, pon, customer-status, alarm
    api/trpc/[trpc]       tRPC (queries, mutations, SSE subscriptions)
    api/auth/[...all]     Better Auth
    api/export/[kind]     streaming Excel exports
    api/cron/reset-demo   nightly demo reset
    sign-in/
  components/
    ui/                   shadcn/ui components (Base UI)
    network/              tables, filters, badges, cards, TanStack charts
    live/                 SSE subscription provider + live indicator
    layout/               app shell
  lib/filters.ts          list filters shared by tables, tRPC and exports (zod)
  server/
    api/                  tRPC routers (dashboard, olt, pon, onu, alarm, live)
    queries/              database queries used by routers and exports
    live/                 change feed (publish, read since cursor, prune)
    sim/                  network simulator, alarm rules, retention
    db/                   Drizzle schema, migrations, seed, reset, bootstrap
```
