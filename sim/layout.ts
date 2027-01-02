import type { Car } from '../src/core/game';

/**
 * Looks for a strong arrangement by swapping and sliding cars until nothing helps, from several
 * random starts. `pool` may hold more cars than there are slots; the rest are left out. `rate` says what a train earns.
 */
export function strongLayout(pool: readonly Car[], slots: number, rate: (cars: readonly Car[]) => number, rng: () => number, starts = 3): Car[] {
  const size = Math.min(slots, pool.length);
  let best = [...pool];
  let bestRate = rate(best.slice(0, size));
  for (let start = 0; start < starts; start += 1) {
    let cars = [...pool];
    if (start > 0) {
      for (let i = cars.length - 1; i > 0; i -= 1) {
        const j = Math.floor(rng() * (i + 1));
        [cars[i], cars[j]] = [cars[j] as Car, cars[i] as Car];
      }
    }
    let current = rate(cars.slice(0, size));
    for (let improved = true; improved;) {
      improved = false;
      for (let i = 0; i < size; i += 1) {
        for (let j = 0; j < cars.length; j += 1) {
          if (i === j) continue;
          const swapped = [...cars];
          [swapped[i], swapped[j]] = [cars[j] as Car, cars[i] as Car];
          const slid = [...cars];
          slid.splice(j, 0, ...slid.splice(i, 1));
          // Swapping is the same both ways round, so it is only tried once.
          for (const option of j > i ? [swapped, slid] : [slid]) {
            const value = rate(option.slice(0, size));
            if (value > current * (1 + 1e-9)) {
              cars = option;
              current = value;
              improved = true;
            }
          }
        }
      }
    }
    if (current > bestRate) {
      best = cars;
      bestRate = current;
    }
  }
  return best.slice(0, size);
}
