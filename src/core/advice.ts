import { CARS, type CarSpec } from '../content/cars';
import { TUNING } from '../content/tuning';
import { slotCost } from './economy';
import { canSpecialize, canStartTrip, isFull, isUnlocked, ownedCount, previewUpgrade, priceOf, reportOf, requestNow, type Car, type GameState } from './game';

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

export type Hint = 'first-car' | 'first-upgrade' | 'second-car' | 'first-trip' | 'travelling' | 'first-neighbors' | 'first-slot' | 'first-find' | 'first-guard' | 'first-specialty' | 'first-request' | 'serving';

/** The one line of help that fits this moment, for new players only. Null once they know the ropes. */
export function nextHint(state: GameState): Hint | null {
  const wish = requestNow(state);
  if (wish && !wish.met && state.stats.requestsServed === 0) return 'serving';
  const everyone = [...state.train, ...state.storage];
  if (state.train.some(canSpecialize) && !everyone.some((c) => c.specialty)) return 'first-specialty';
  if (!state.trip && state.stats.requestsServed === 0 && state.stops < 12 && state.routes.some((r) => r.request)) return 'first-request';
  if (state.stops >= 3) {
    const newToRoutes = state.stops < 6 && state.stats.trips.scenic + state.stats.trips.wild < 2;
    return newToRoutes && !state.trip && ownedCount(state, 'guard') === 0 ? 'first-guard' : null;
  }
  const owned = state.train.length + state.storage.length;
  if (owned === 0) return 'first-car';
  if (state.stops > 0) {
    const has = (kind: Car['kind']) => state.train.some((c) => c.kind === kind);
    const linked = reportOf(state).links.some((l) => l.effect > 0);
    if (!linked && has('greenhouse') && (has('tea') || has('bakery'))) return 'first-neighbors';
    if (isFull(state) && slotCost(state.slots) <= state.coins) return 'first-slot';
    if (state.stops === 1 && state.collection.found.boxes && !state.train.some((c) => c.look)) return 'first-find';
    return null;
  }
  if (owned === 1) {
    if (priceOf(state, 'sleeper') <= state.coins) return 'second-car';
    const tea = state.train[0];
    if (tea && tea.level < 4 && previewUpgrade(state, tea.id, 1).affordable) return 'first-upgrade';
  }
  if (canStartTrip(state)) return 'first-trip';
  return state.trip !== null ? 'travelling' : null;
}
