import { CARS, type CarSpec } from '../content/cars';
import { TUNING } from '../content/tuning';
import { slotCost } from './economy';
import { canStartTrip, isFull, isUnlocked, ownedCount, previewUpgrade, priceOf, type Car, type GameState } from './game';

export type Suggestion =
  | { readonly type: 'car'; readonly car: CarSpec }
  | { readonly type: 'slot' }
  | { readonly type: 'upgrade'; readonly car: Car }
  | { readonly type: 'trip' };

/** One sensible next step for the welcome-back panel. It never comments on the layout. */
export function suggest(state: GameState): Suggestion | null {
  const fresh = CARS.filter(
    (c) => c.base > 0 && isUnlocked(state, c.kind) && ownedCount(state, c.kind) === 0 && priceOf(state, c.kind) <= state.coins,
  ).at(-1);
  const slotAffordable = state.slots < TUNING.maxSlots && slotCost(state.slots) <= state.coins;
  if (isFull(state) && slotAffordable) return { type: 'slot' };
  if (fresh) return { type: 'car', car: fresh };
  let best: { car: Car; payback: number } | null = null;
  for (const car of state.train) {
    const quote = previewUpgrade(state, car.id, 1);
    if (!quote.affordable || quote.delta <= 0) continue;
    const payback = quote.cost / quote.delta;
    if (!best || payback < best.payback) best = { car, payback };
  }
  if (best) return { type: 'upgrade', car: best.car };
  return canStartTrip(state) ? { type: 'trip' } : null;
}
