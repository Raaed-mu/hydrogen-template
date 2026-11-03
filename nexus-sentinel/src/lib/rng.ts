export type Rng = () => number;

export function mulberry32(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const pick = <T,>(r: Rng, arr: readonly T[]): T => arr[Math.floor(r() * arr.length)];

export function weighted<T>(r: Rng, items: readonly [T, number][]): T {
  const total = items.reduce((s, [, w]) => s + w, 0);
  let x = r() * total;
  for (const [v, w] of items) {
    x -= w;
    if (x <= 0) return v;
  }
  return items[items.length - 1][0];
}

export const between = (r: Rng, min: number, max: number) => min + r() * (max - min);
export const intBetween = (r: Rng, min: number, max: number) => Math.floor(between(r, min, max + 1));

export function gaussian(r: Rng, mean = 0, sd = 1) {
  const u = Math.max(r(), 1e-9);
  const v = r();
  return mean + sd * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

export const hex = (r: Rng, len: number) => Array.from({ length: len }, () => Math.floor(r() * 16).toString(16)).join('');
export const alnum = (r: Rng, len: number) => {
  const c = 'ABCDEFGHJKLMNPQRSTUVWXYZ0123456789';
  return Array.from({ length: len }, () => c[Math.floor(r() * c.length)]).join('');
};
export const digits = (r: Rng, len: number) => Array.from({ length: len }, () => Math.floor(r() * 10)).join('');
export const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
