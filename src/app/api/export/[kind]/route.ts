import { PassThrough, Readable } from 'node:stream';
import ExcelJS from 'exceljs';
import { headers } from 'next/headers';
import {
   alarmListFilters,
   LABELS,
   oltListFilters,
   onuListFilters,
   ponListFilters,
   titleCase,
} from '@/lib/filters';
import { auth } from '@/lib/auth';
import { listAlarms } from '@/server/queries/alarm';
import { listOlts } from '@/server/queries/olt';
import { listOnus } from '@/server/queries/onu';
import { listPorts } from '@/server/queries/pon';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/** Rows per database read, and the most rows one export may contain. */
const BATCH = 2000;
const MAX_ROWS = 100_000;

type Sheet = {
   file: string;
   columns: { header: string; key: string; width: number }[];
   /** One page of rows, already shaped for the sheet. */
   page: (limit: number, offset: number) => Promise<Record<string, unknown>[]>;
};

function sheetFor(kind: string, query: Record<string, string>): Sheet | null {
   switch (kind) {
      case 'olts': {
         const f = oltListFilters.parse(query);
         return {
            file: 'olt-list',
            columns: [
               { header: 'OLT name', key: 'name', width: 30 },
               { header: 'Division', key: 'zone', width: 14 },
               { header: 'Vendor', key: 'vendor', width: 10 },
               { header: 'Model', key: 'model', width: 14 },
               { header: 'OLT IP', key: 'ip', width: 16 },
               { header: 'Status', key: 'status', width: 10 },
               { header: 'PON ports', key: 'ponCount', width: 11 },
               { header: 'PON down', key: 'ponDown', width: 11 },
               { header: 'Active alarms', key: 'issues', width: 14 },
            ],
            page: async (limit, offset) =>
               (await listOlts(f, { limit, offset })).rows.map((r) => ({
                  ...r,
                  zone: titleCase(r.zone),
                  status: LABELS.oltStatus[r.status],
               })),
         };
      }
      case 'pons': {
         const f = ponListFilters.parse(query);
         return {
            file: 'pon-ports',
            columns: [
               { header: 'Division', key: 'zone', width: 14 },
               { header: 'OLT', key: 'oltName', width: 30 },
               { header: 'OLT IP', key: 'oltIp', width: 16 },
               { header: 'PON', key: 'portNo', width: 6 },
               { header: 'Vendor', key: 'vendor', width: 10 },
               { header: 'Model', key: 'model', width: 14 },
               { header: 'Status', key: 'status', width: 10 },
               { header: 'Temperature (°C)', key: 'temperature', width: 16 },
               { header: 'Tx power (dBm)', key: 'txPower', width: 15 },
               { header: 'Bias (mA)', key: 'biasCurrent', width: 10 },
               { header: 'Voltage (V)', key: 'voltage', width: 11 },
               { header: 'ONUs', key: 'onuCount', width: 8 },
               { header: 'ONUs down', key: 'onuDown', width: 11 },
            ],
            page: async (limit, offset) =>
               (await listPorts(f, { limit, offset })).rows.map((r) => ({
                  ...r,
                  zone: titleCase(r.zone),
                  status: LABELS.ponStatus[r.status],
               })),
         };
      }
      case 'onus': {
         const f = onuListFilters.parse(query);
         return {
            file: 'customer-onus',
            columns: [
               { header: 'Division', key: 'zone', width: 14 },
               { header: 'OLT', key: 'oltName', width: 30 },
               { header: 'OLT IP', key: 'oltIp', width: 16 },
               { header: 'PON', key: 'portNo', width: 6 },
               { header: 'ONU', key: 'onuNo', width: 6 },
               { header: 'Vendor', key: 'vendor', width: 10 },
               { header: 'Type', key: 'type', width: 8 },
               { header: 'Customer ID', key: 'customerId', width: 14 },
               { header: 'Customer', key: 'customerName', width: 24 },
               { header: 'ONU MAC', key: 'mac', width: 20 },
               { header: 'Status', key: 'status', width: 11 },
               { header: 'Status since', key: 'statusChangedAt', width: 20 },
               { header: 'Rx power (dBm)', key: 'rxPower', width: 15 },
               { header: 'Tx power (dBm)', key: 'txPower', width: 15 },
               { header: 'Temperature (°C)', key: 'temperature', width: 16 },
               { header: 'Voltage (V)', key: 'voltage', width: 11 },
               { header: 'Bias (mA)', key: 'biasCurrent', width: 10 },
            ],
            page: async (limit, offset) =>
               (await listOnus(f, { limit, offset })).rows.map((r) => ({
                  ...r,
                  zone: titleCase(r.zone),
                  status: LABELS.onuStatus[r.status],
               })),
         };
      }
      case 'alarms': {
         const f = alarmListFilters.parse(query);
         return {
            file: `${f.deviceType}-alarms`,
            columns: [
               { header: 'Severity', key: 'severity', width: 10 },
               { header: 'Device', key: 'deviceType', width: 8 },
               { header: 'Division', key: 'zone', width: 14 },
               { header: 'OLT', key: 'oltName', width: 30 },
               { header: 'OLT IP', key: 'oltIp', width: 16 },
               { header: 'PON', key: 'portNo', width: 6 },
               { header: 'ONU', key: 'onuNo', width: 6 },
               { header: 'Customer ID', key: 'customerId', width: 14 },
               { header: 'Vendor', key: 'vendor', width: 10 },
               { header: 'Model', key: 'model', width: 14 },
               { header: 'Reason', key: 'reason', width: 40 },
               { header: 'Raised at', key: 'raisedAt', width: 20 },
            ],
            page: async (limit, offset) =>
               (await listAlarms(f, { limit, offset })).rows.map((r) => ({
                  ...r,
                  severity: LABELS.severity[r.severity],
                  deviceType: LABELS.deviceType[r.deviceType],
                  zone: titleCase(r.zone),
               })),
         };
      }
      default:
         return null;
   }
}

/**
 * Excel export of a whole filtered list (every page). Rows are read from the database in batches
 * and streamed into the workbook, so memory stays flat however many rows the filter matches.
 */
export async function GET(request: Request, { params }: { params: Promise<{ kind: string }> }) {
   const session = await auth.api.getSession({ headers: await headers() });
   if (!session) return new Response('Unauthorized', { status: 401 });

   const query = Object.fromEntries(new URL(request.url).searchParams);
   const sheet = sheetFor((await params).kind, query);
   if (!sheet) return new Response('Unknown export', { status: 404 });

   const out = new PassThrough();
   const workbook = new ExcelJS.stream.xlsx.WorkbookWriter({ stream: out, useStyles: true });
   const ws = workbook.addWorksheet('data', { views: [{ state: 'frozen', ySplit: 1 }] });
   ws.columns = sheet.columns;
   ws.getRow(1).font = { bold: true };
   ws.getRow(1).commit();

   void (async () => {
      try {
         for (let offset = 0; offset < MAX_ROWS; offset += BATCH) {
            const rows = await sheet.page(Math.min(BATCH, MAX_ROWS - offset), offset);
            for (const row of rows) ws.addRow(row).commit();
            if (rows.length < BATCH) break;
         }
         ws.commit();
         await workbook.commit();
      } catch (err) {
         console.error('[export] failed', err);
         out.destroy(err instanceof Error ? err : new Error(String(err)));
      }
   })();

   const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
   return new Response(Readable.toWeb(out) as ReadableStream, {
      headers: {
         'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
         'Content-Disposition': `attachment; filename="${sheet.file}-${stamp}.xlsx"`,
         'Cache-Control': 'no-store',
      },
   });
}
