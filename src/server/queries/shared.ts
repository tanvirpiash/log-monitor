import 'server-only';
import { type AnyColumn, asc, desc, type SQL, sql } from 'drizzle-orm';

/** `%term%` for ILIKE, with LIKE wildcards in the user's text escaped. */
export const likeTerm = (search: string) => `%${search.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;

export const orderBy = (column: AnyColumn | SQL, dir: 'asc' | 'desc') =>
   dir === 'desc' ? desc(column) : asc(column);

export const offsetOf = (f: { page: number; pageSize: number }) => (f.page - 1) * f.pageSize;

/** count(*) as a plain number. */
export const countAll = sql<number>`count(*)::int`;

/** count(*) filter (where …) as a plain number. */
export const countWhere = (where: SQL) => sql<number>`(count(*) filter (where ${where}))::int`;
