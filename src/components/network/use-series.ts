'use client';

import { useState } from 'react';

/**
 * Keeps the last `size` values a number has had while this page is open (it changes as live
 * updates arrive), for sparklines. Adjusts state during render, not in an effect.
 */
export function useSeries(value: number | undefined, size = 30) {
   const [state, setState] = useState<{ last: number | undefined; values: number[] }>({
      last: undefined,
      values: [],
   });
   if (value !== undefined && value !== state.last) {
      setState({ last: value, values: [...state.values, value].slice(-size) });
   }
   return state.values;
}
