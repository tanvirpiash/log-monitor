import { notFound } from 'next/navigation';

/** Route segment → positive integer, or a 404. */
export function idParam(raw: string) {
   const n = Number(raw);
   if (!Number.isInteger(n) || n <= 0) notFound();
   return n;
}
