import { CAR, CARS, type CarKind } from '../src/content/cars';
import { TUNING } from '../src/content/tuning';
import { REQUEST, REQUEST_TUNING } from '../src/content/requests';
import { SPECIALTIES } from '../src/content/specialties';
import { FIND, FINDS, type PassengerId, type TrinketId } from '../src/content/finds';
import { PAINTS } from '../src/content/looks';
import { slotCost } from '../src/core/economy';
import { forecast } from '../src/core/encounter';
import { aboard, seatsOn, trinketFits } from '../src/core/finds';
import {
  act, applyAway, canStartTrip, cargoOn, findCar, repaintCost, reportOf, scout, isFull, isUnlocked, newGame, ownedCount, previewPlacements, previewUpgrade, priceOf,
  canSpecialize, rateOf, requestMet, tick, type Action, type Car, type GameState,
} from '../src/core/game';
import { strongLayout } from './layout';
import { createRng } from './rng';

export type Style = 'optimizer' | 'casual' | 'decorator' | 'hunter' | 'rarely';

export interface Plan {
  readonly style: Style;
  readonly sessionMinutes: number;
  /** Real hours between the end of one session and the start of the next. */
  readonly gapHours: number;
}

export interface Report {
  readonly plan: Plan;
  readonly finished: boolean;
  readonly minutes: number;
  readonly sessions: number;
  /** Active minutes when each car type was first bought. */
  readonly firstBought: Partial<Record<CarKind, number>>;
  /** Longest active stretch, in seconds, in which spending never added up to 1% more earnings. */
  readonly longestWait: number;
  readonly longestWaitAt: number;
  readonly layoutValue: number;
  /** Car types that each earn at least 3% of the whole. If this is low, most of the layout doesn't matter. */
  readonly typesThatMatter: number;
  readonly state: GameState;
  readonly findsOwned: number;
  /** Requests accepted, and how many were served. */
  readonly asked: number;
}

/** How often a simulated player looks up and does something. */
const STEP = 5;

interface Option {
  readonly action: Action;
  readonly cost: number;
  readonly gain: number;
}

function options(state: GameState): Option[] {
  const list: Option[] = [];
  const bestSpot = (from: GameState, kind: CarKind) =>
    previewPlacements(from, { buy: kind }).reduce((a, b) => (b.delta > a.delta ? b : a));
  const kinds = CARS.filter((c) => c.base > 0 && isUnlocked(state, c.kind)).map((c) => c.kind);
  for (const kind of kinds) {
    const spot = bestSpot(state, kind);
    list.push({ action: { type: 'place', source: { buy: kind }, index: spot.index }, cost: priceOf(state, kind), gain: spot.delta });
  }
  if (isFull(state) && state.slots < TUNING.maxSlots) {
    // A slot is worth the best car that could fill it.
    const wider = { ...state, slots: state.slots + 1 };
    for (const kind of kinds) {
      list.push({ action: { type: 'buySlot' }, cost: slotCost(state.slots) + priceOf(state, kind), gain: bestSpot(wider, kind).delta });
    }
  }
  for (const car of state.train) {
    if (car.kind === 'guard') continue;
    const quote = previewUpgrade(state, car.id, 1);
    list.push({ action: { type: 'upgrade', id: car.id, count: 1 }, cost: quote.cost, gain: quote.delta });
  }
  return list.filter((o) => o.gain > 0);
}

const actionCost = (state: GameState, o: Option): number => (o.action.type === 'buySlot' ? slotCost(state.slots) : o.cost);

export function play(plan: Plan, seed: number, maxMinutes = 400): Report {
  const rng = createRng(seed);
  const pick = <T>(list: readonly T[]): T | undefined => list[Math.floor(rng() * list.length)];
  let now = 1_000_000;
  let state = newGame(now, seed * 7919);
  const firstBought: Partial<Record<CarKind, number>> = {};
  let wait = 0;
  let grownFrom = 0;
  let longestWait = 0;
  let longestWaitAt = 0;
  let sessions = 1;
  let sessionSeconds = 0;
  let arrangedFor = '';
  let asked = 0;
  const minutes = () => state.stats.activeSeconds / 60;

  const run = (action: Action): boolean => {
    const result = act(state, action);
    if (result.events.length === 0) return false;
    for (const e of result.events) if (e.type === 'bought') firstBought[e.car.kind] ??= minutes();
    state = result.state;
    return true;
  };

  /** Buys whatever pays for itself soonest, counting the wait to afford it. */
  const optimize = () => {
    for (let guard = 0; guard < 200; guard += 1) {
      const income = Math.max(rateOf(state), 0.01);
      const score = (o: Option) => Math.max(0, o.cost - state.coins) / income + o.cost / o.gain;
      const best = options(state).reduce<Option | null>((a, b) => (!a || score(b) < score(a) ? b : a), null);
      if (!best || actionCost(state, best) > state.coins || !run(best.action)) return;
    }
  };

  const arrangeWell = () => {
    const request = state.trip?.route.request ?? null;
    const setup = () => [...state.train, ...state.storage].map((c) => c.id + (canSpecialize(c) ? 'x' : '')).sort().join() + state.slots + aboard(state).join() + (request ?? '');
    if (setup() === arrangedFor) return;
    const all = [...state.train, ...state.storage];
    const guards = all.filter((c) => c.kind === 'guard').slice(0, plan.style === 'hunter' ? 2 : 1);
    // Two guards stand near the ends, one stands in the middle.
    const withGuards = (cars: readonly Car[]) => {
      const train = [...cars];
      guards.forEach((g, i) => train.splice(guards.length === 1 ? Math.floor(train.length / 2) : i === 0 ? 2 : train.length - 2, 0, g));
      return train;
    };
    // A request adds its seconds of pay to the trip's own.
    const worth = (cars: readonly Car[]) => {
      const train = withGuards(cars);
      return rateOf(state, train) * (request && requestMet(train, request) ? 1 + (REQUEST[request].seconds * REQUEST_TUNING.routePay[state.trip?.route.kind ?? 'gentle']) / 180 : 1);
    };
    let pool = all.filter((c) => c.kind !== 'guard');
    const space = state.slots - guards.length;
    // The pool starts as the train stands, so a familiar train needs no random restarts.
    let chosen = strongLayout(pool, space, worth, rng, 1);
    // Tries both specialties on every car that may choose, then arranges again around the answers.
    for (let round = 0; round < 2; round += 1) {
      let changed = false;
      for (const { id } of chosen) {
        const car = chosen.find((c) => c.id === id);
        if (!car || !(canSpecialize(car) || (car.specialty && !state.trip))) continue;
        const best = (SPECIALTIES[car.kind] ?? []).map((s) => chosen.map((c) => (c.id === id ? { ...c, specialty: s.id } : c)))
          .reduce((a, b) => (worth(b) > worth(a) ? b : a));
        if (worth(best) > worth(chosen) || canSpecialize(car)) { chosen = best; changed = true; }
      }
      if (!changed) break;
      pool = [...chosen, ...pool.filter((c) => !chosen.some((k) => k.id === c.id))];
      chosen = strongLayout(pool, space, worth, rng, 1);
    }
    const train = withGuards(chosen);
    const kept = new Set(train.map((c) => c.id));
    state = { ...state, train, storage: [...state.train, ...state.storage].filter((c) => !kept.has(c.id)) };
    arrangedFor = setup();
  };

  /** Buys whatever is cheapest and puts it anywhere. */
  const drift = () => {
    for (let guard = 0; guard < 4; guard += 1) {
      const affordable = options(state).filter((o) => actionCost(state, o) <= state.coins);
      // A shiny new car or an extra slot is more tempting than a level.
      const fresh = affordable.filter((o) => o.action.type === 'place' && 'buy' in o.action.source
        && ownedCount(state, o.action.source.buy) === 0 && !isFull(state));
      const slot = affordable.filter((o) => o.action.type === 'buySlot');
      const cheapest = affordable.filter((o) => o.action.type === 'upgrade').sort((a, b) => a.cost - b.cost);
      const choice = fresh.at(-1) ?? slot[0] ?? cheapest[0];
      if (!choice) return;
      const index = Math.floor(rng() * (state.train.length + 1));
      run(choice.action.type === 'place' ? { ...choice.action, index } : choice.action);
    }
  };

  /** One of everything, repainted (25% of its price), then sorted by color with no eye on the numbers. */
  const decorate = () => {
    for (const car of CARS) {
      if (isUnlocked(state, car.kind) && ownedCount(state, car.kind) === 0 && state.coins >= priceOf(state, car.kind)) {
        if (isFull(state) && !run({ type: 'buySlot' })) continue;
        run({ type: 'buy', kind: car.kind });
      }
    }
    const plain = state.train.find((c) => !c.painted);
    if (plain && state.coins >= repaintCost(plain)) run({ type: 'decorate', id: plain.id, look: { paint: (pick(PAINTS) ?? PAINTS[0])?.id ?? 'clay' } });
    const car = pick(state.train);
    if (car) run({ type: 'upgrade', id: car.id, count: 1 });
    if (state.stats.moves < state.train.length * 3 && car) {
      run({ type: 'place', source: { id: car.id }, index: Math.floor(rng() * state.train.length) });
    }
  };

  /** Wears the best of everything found, which costs nothing. */
  const useFinds = () => {
    const { found } = state.collection;
    if (found.moonlight && !state.collection.moonlight) run({ type: 'skin', on: true });
    for (const t of FINDS.filter((f) => f.kind === 'trinket' && found[f.id]).map((f) => f.id as TrinketId)) {
      const report = reportOf(state);
      const best = state.train.map((c, i) => ({ c, worth: report.cars[i]?.solo ?? 0 }))
        .filter(({ c }) => trinketFits(t, c) && (!c.trinket || c.trinket === t)).sort((a, b) => b.worth - a.worth)[0];
      if (best && best.c.trinket !== t) run({ type: 'equip', trinket: t, id: best.c.id });
    }
    const wanted = (['drummer', 'chef', 'conductor', 'fox'] as PassengerId[]).filter((p) => found[p]).slice(0, seatsOn(state.train.length));
    for (const p of wanted) if (!aboard(state).includes(p)) run({ type: 'seat', passenger: p, on: true });
    const dearest = FINDS.filter((f) => !found[f.id]).sort((a, b) => FIND[b.id].rarity.length - FIND[a.id].rarity.length);
    for (const f of dearest) if (run({ type: 'buyFind', find: f.id })) break;
    if (plan.style === 'casual' && rng() < 0.9) return;
    const roof = found.snowglobe ? 'snowglobe' : found.lanterns ? 'lanterns' : null;
    const trim = found.copper ? 'copper' : found.boxes ? 'boxes' : null;
    for (const c of state.train) {
      if ((c.look?.roof ?? null) !== roof || (c.look?.trim ?? null) !== trim || (found.aurora && c.look?.paint !== 'aurora')) {
        run({ type: 'decorate', id: c.id, look: { roof, trim, ...(found.aurora ? { paint: 'aurora' as const } : {}) } });
      }
    }
  };

  /** Hires and trains guards, spending at most a share of what one trip's cargo pays. */
  const hireGuards = () => {
    if (!isUnlocked(state, 'guard') || plan.style === 'casual') return;
    const share = plan.style === 'hunter' ? 1 : 0.5;
    const wanted = plan.style === 'hunter' && state.slots > 8 ? 2 : 1;
    const budget = () => Math.min(state.coins, cargoOn(state, 'gentle') * share);
    if (ownedCount(state, 'guard') < wanted && priceOf(state, 'guard') <= budget()) run({ type: 'buy', kind: 'guard' });
    for (const g of [...state.train, ...state.storage].filter((c) => c.kind === 'guard')) {
      for (let n = 0; n < 3; n += 1) {
        const now = findCar(state, g.id);
        if (!now || previewUpgrade(state, g.id, 1).cost > budget()) break;
        run({ type: 'upgrade', id: g.id, count: 1 });
      }
    }
  };

  /** Picks a specialty without comparing. */
  const specializeAnyhow = () => {
    for (const c of state.train.filter(canSpecialize)) run({ type: 'specialize', id: c.id, specialty: pick(SPECIALTIES[c.kind] ?? [])?.id ?? '' });
  };

  const chooseRoute = (): number => {
    const safe = state.routes.map((r) => { const met = scout(state, r); return met ? forecast(met) : 'safe'; });
    switch (plan.style) {
      case 'hunter': return 2;
      case 'casual': return Math.floor(rng() * 3);
      case 'decorator': return 1;
      // Takes the best route it can win, and otherwise plays it safe.
      default: return safe[2] === 'safe' ? 2 : safe[1] === 'safe' ? 1 : 0;
    }
  };

  const finished = () => state.stops >= TUNING.regionGoalStops && state.coins >= TUNING.regionGoalCoins;
  let hunterStop = -1;

  while (!finished() && minutes() < maxMinutes) {
    // Once every stop is done and income is high, players save up for the toll.
    const saving = state.stops >= TUNING.regionGoalStops - 1
      && (TUNING.regionGoalCoins - state.coins) / Math.max(rateOf(state), 1) < 240;
    if (canStartTrip(state)) {
      useFinds();
      if (!saving) hireGuards();
      run({ type: 'startTrip', route: chooseRoute() });
      if (state.trip?.route.request) asked += 1;
    }
    if (!saving) {
      switch (plan.style) {
        case 'optimizer':
        case 'rarely':
          optimize();
          arrangeWell();
          break;
        case 'casual':
          if (rng() < 0.5) drift();
          specializeAnyhow();
          break;
        case 'decorator':
          decorate();
          specializeAnyhow();
          break;
        case 'hunter':
          // Watches the route, and spends in one burst at each stop.
          if (state.trip) arrangeWell();
          if (state.stops !== hunterStop || state.stops === 0) {
            hunterStop = state.stops;
            optimize();
            arrangeWell();
          }
          break;
      }
    }
    if (saving || rateOf(state) >= grownFrom * 1.01) {
      grownFrom = rateOf(state);
      wait = 0;
    } else {
      wait += STEP;
    }
    if (wait > longestWait) {
      longestWait = wait;
      longestWaitAt = minutes();
    }
    now += STEP * 1000;
    state = tick(state, STEP, now).state;
    sessionSeconds += STEP;
    if (sessionSeconds >= plan.sessionMinutes * 60 && !finished()) {
      now += plan.gapHours * 3_600_000;
      state = applyAway(state, now).state;
      sessionSeconds = 0;
      sessions += 1;
      wait = 0;
    }
  }
  const report = reportOf(state);
  const share = new Map<CarKind, number>();
  state.train.forEach((c, i) => share.set(c.kind, (share.get(c.kind) ?? 0) + (report.cars[i]?.earnings ?? 0) / report.total));
  return {
    plan, finished: finished(), minutes: minutes(), sessions, firstBought, longestWait, longestWaitAt,
    layoutValue: report.total / report.totalWithoutNeighbors, state,
    asked, findsOwned: Object.keys(state.collection.found).length,
    typesThatMatter: [...share.values()].filter((v) => v >= 0.03).length,
  };
}

export const describeTrain = (state: GameState): string =>
  state.train.map((c) => `${CAR[c.kind].name} ${c.level}${c.specialty ? ` ${c.specialty}` : ''}`).join(' · ');
