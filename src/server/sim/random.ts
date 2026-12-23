/** Small deterministic PRNG (mulberry32) so the seeded demo network is the same on every reset. */
export function createRandom(seed = 20_240_515) {
   let a = seed >>> 0;
   const next = () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
   };
   return {
      next,
      /** Float in [min, max). */
      between: (min: number, max: number) => min + next() * (max - min),
      /** Integer in [min, max]. */
      int: (min: number, max: number) => Math.floor(min + next() * (max - min + 1)),
      chance: (p: number) => next() < p,
      pick: <T>(list: readonly T[]) => list[Math.floor(next() * list.length)]!,
      /** Roughly normal (sum of 3 uniforms), centred on `mean`. */
      around: (mean: number, spread: number) => mean + ((next() + next() + next()) / 3 - 0.5) * 2 * spread,
   };
}
export type Random = ReturnType<typeof createRandom>;

export const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));
export const round = (n: number, digits = 2) => Math.round(n * 10 ** digits) / 10 ** digits;

export function mac(r: Random, prefix: string) {
   const hex = () => r.int(0, 255).toString(16).padStart(2, '0').toUpperCase();
   return `${prefix}:${hex()}:${hex()}:${hex()}`;
}
