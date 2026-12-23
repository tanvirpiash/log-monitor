'use client';

import { useMemo } from 'react';
import type { z } from 'zod';
import { useUrlState } from '@/hooks/use-url-state';

type Patch = Record<string, string | number | boolean | null | undefined>;

/**
 * List filters kept in the URL (shareable, survive reload), parsed with the same zod schema the
 * server uses. `fixed` values (e.g. the OLT of the page) are applied on top and never written to
 * the URL. Changing any filter except `page` goes back to page 1.
 */
export function useListFilters<S extends z.ZodType>(schema: S, fixed?: Record<string, unknown>) {
   const [params, setParams] = useUrlState();
   const query = params.toString();
   const fixedKey = JSON.stringify(fixed ?? {});

   const filters = useMemo(
      () =>
         schema.parse({
            ...Object.fromEntries(new URLSearchParams(query)),
            ...JSON.parse(fixedKey),
         }) as z.output<S>,
      [schema, query, fixedKey],
   );

   const setFilters = (patch: Patch) => {
      const next: Record<string, string | null> = {};
      for (const [k, v] of Object.entries(patch))
         next[k] = v === undefined || v === null || v === false ? null : String(v);
      if (!('page' in patch)) next.page = null;
      setParams(next);
   };

   return { filters, setFilters, query };
}
