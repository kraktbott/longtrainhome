/** One step of a small seeded generator (mulberry32). The seed lives in the save, so every result can be reproduced. */
export function roll(seed: number): { readonly value: number; readonly seed: number } {
  const next = (seed + 0x6d2b79f5) >>> 0;
  let t = next;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return { value: ((t ^ (t >>> 14)) >>> 0) / 4294967296, seed: next };
}

/** A generator that remembers its seed, for code that needs several rolls in a row. */
export class Dice {
  constructor(public seed: number) {}

  next(): number {
    const { value, seed } = roll(this.seed);
    this.seed = seed;
    return value;
  }

  pick<T>(list: readonly T[]): T {
    return list[Math.floor(this.next() * list.length)] as T;
  }
}
