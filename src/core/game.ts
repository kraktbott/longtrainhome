import { CAR, CARS, SECRET_PAIRS, type CarKind, type CarSpec, type SecretId } from '../content/cars';
import { TUNING } from '../content/tuning';
import { copyPrice, quoteUpgrade, slotCost, trainReport } from './economy';

export interface Car {
  readonly id: number;
  readonly kind: CarKind;
  readonly level: number;
}

interface Layout {
  readonly train: readonly number[];
  readonly storage: readonly number[];
}

export interface GameState {
  readonly coins: number;
  readonly slots: number;
  /** Front to back. The engine is not included. */
  readonly train: readonly Car[];
  readonly storage: readonly Car[];
  readonly nextId: number;
  readonly stops: number;
  /** Seconds into the current trip, or null on the Slow Line. */
  readonly tripElapsed: number | null;
  readonly pairsFound: readonly SecretId[];
  readonly goalReached: boolean;
  readonly stats: {
    readonly activeSeconds: number;
    readonly coinsEarned: number;
    readonly bestRate: number;
    readonly longestTrain: number;
    readonly moves: number;
  };
  /** Wall-clock milliseconds when the train was last seen running. */
  readonly lastSeen: number;
  /** Earlier layouts for undo, oldest first. Not saved. */
  readonly history: readonly Layout[];
}

/** Something being placed: a car already owned, or a new one from the shop. */
export type Source = { readonly id: number } | { readonly buy: CarKind };

export type Action =
  | { readonly type: 'place'; readonly source: Source; readonly index: number }
  /** Buys to the back of the train, or into storage if the train is full. */
  | { readonly type: 'buy'; readonly kind: CarKind }
  | { readonly type: 'store'; readonly id: number }
  | { readonly type: 'buySlot' }
  | { readonly type: 'upgrade'; readonly id: number; readonly count: 1 | 10 | 'max' }
  | { readonly type: 'undo' }
  | { readonly type: 'startTrip' };

export type GameEvent =
  | { readonly type: 'layout'; readonly cause: 'place' | 'store' | 'undo'; readonly delta: number }
  | { readonly type: 'bought'; readonly car: Car; readonly delta: number; readonly stored: boolean }
  | { readonly type: 'slot'; readonly slots: number }
  | { readonly type: 'upgraded'; readonly id: number; readonly levels: number; readonly delta: number; readonly milestone: number | null }
  | { readonly type: 'discovered'; readonly pair: SecretId }
  | { readonly type: 'departed' }
  | { readonly type: 'arrived'; readonly stop: number; readonly cargo: number; readonly unlocked: readonly CarKind[] }
  | { readonly type: 'goal' };

export interface Result {
  readonly state: GameState;
  readonly events: readonly GameEvent[];
}

export function newGame(now: number): GameState {
  return {
    coins: TUNING.startCoins,
    slots: TUNING.startSlots,
    train: [],
    storage: [],
    nextId: 1,
    stops: 0,
    tripElapsed: null,
    pairsFound: [],
    goalReached: false,
    stats: { activeSeconds: 0, coinsEarned: 0, bestRate: 0, longestTrain: 0, moves: 0 },
    lastSeen: now,
    history: [],
  };
}

// ---------- Reading the state ----------

export const rateOf = (state: GameState): number => trainReport(state.train).total;

export function ownedCount(state: GameState, kind: CarKind): number {
  return [...state.train, ...state.storage].filter((c) => c.kind === kind).length;
}

export const isUnlocked = (state: GameState, kind: CarKind): boolean => state.stops >= CAR[kind].unlockStop;

export const priceOf = (state: GameState, kind: CarKind): number => copyPrice(kind, ownedCount(state, kind));

export const nextUnlock = (state: GameState): CarSpec | null => CARS.find((c) => c.unlockStop > state.stops) ?? null;

export const isFull = (state: GameState): boolean => state.train.length >= state.slots;

export function findCar(state: GameState, id: number): Car | null {
  return state.train.find((c) => c.id === id) ?? state.storage.find((c) => c.id === id) ?? null;
}

export function canStartTrip(state: GameState): boolean {
  if (state.tripElapsed !== null || state.train.length === 0) return false;
  return state.stops > 0
    || state.train.length + state.storage.length >= 2
    || state.stats.activeSeconds >= TUNING.firstTripSeconds;
}

/** Length of the trip that is running or comes next. */
export const tripLength = (state: GameState): number => TUNING.firstTripsSeconds[state.stops] ?? TUNING.tripSeconds;

export const cargoNow = (state: GameState): number => rateOf(state) * TUNING.gentleCargoSeconds;

// ---------- Arranging ----------

function remove<T>(list: readonly T[], index: number): T[] {
  return list.filter((_, i) => i !== index);
}

function insert<T>(list: readonly T[], index: number, item: T): T[] {
  return [...list.slice(0, index), item, ...list.slice(index)];
}

interface Arrangement {
  readonly train: readonly Car[];
  readonly storage: readonly Car[];
  readonly swapped: boolean;
}

/**
 * The train after dropping `source` at `index`. Cars slide aside to make room. If a car comes
 * from outside and the train is full, it trades places with the car at `index`, which is stored.
 * Used by both the live preview and the real move, so they can never disagree.
 */
function arrange(state: GameState, source: Source, index: number): Arrangement | null {
  const from = 'id' in source ? state.train.findIndex((c) => c.id === source.id) : -1;
  const car = 'id' in source
    ? findCar(state, source.id)
    : { id: state.nextId, kind: source.buy, level: 1 };
  if (!car || !Number.isInteger(index) || index < 0) return null;

  if (from >= 0) {
    if (index >= state.train.length) return null;
    return { train: insert(remove(state.train, from), index, car), storage: state.storage, swapped: false };
  }
  const storage = state.storage.filter((c) => c.id !== car.id);
  if (!isFull(state)) {
    return index > state.train.length ? null : { train: insert(state.train, index, car), storage, swapped: false };
  }
  const out = state.train[index];
  if (!out) return null;
  return { train: state.train.map((c, i) => (i === index ? car : c)), storage: [...storage, out], swapped: true };
}

export interface Placement {
  readonly index: number;
  /** Change in the whole train's coins per second. */
  readonly delta: number;
  /** The car that would go to storage, when the train is full. */
  readonly replaces: Car | null;
}

/** What every possible drop position would do to total earnings. */
export function previewPlacements(state: GameState, source: Source): Placement[] {
  const before = rateOf(state);
  const result: Placement[] = [];
  for (let index = 0; index <= state.train.length; index += 1) {
    const next = arrange(state, source, index);
    if (!next) continue;
    result.push({
      index,
      delta: trainReport(next.train).total - before,
      replaces: next.swapped ? (state.train[index] ?? null) : null,
    });
  }
  return result;
}

/** The cars on the train if `source` were dropped at `index`. Null if that isn't possible. */
export const previewTrain = (state: GameState, source: Source, index: number): readonly Car[] | null =>
  arrange(state, source, index)?.train ?? null;

/** Change in total coins per second from storing a car. */
export function previewStore(state: GameState, id: number): number {
  return trainReport(state.train.filter((c) => c.id !== id)).total - rateOf(state);
}

export interface UpgradePreview {
  readonly levels: number;
  readonly cost: number;
  readonly delta: number;
  readonly affordable: boolean;
}

export function previewUpgrade(state: GameState, id: number, count: 1 | 10 | 'max'): UpgradePreview {
  const car = findCar(state, id);
  if (!car) return { levels: 0, cost: 0, delta: 0, affordable: false };
  const { levels, cost } = quoteUpgrade(car, count, state.coins);
  const upgraded = state.train.map((c) => (c.id === id ? { ...c, level: c.level + levels } : c));
  return {
    levels,
    cost,
    delta: trainReport(upgraded).total - rateOf(state),
    affordable: levels > 0 && cost <= state.coins,
  };
}

// ---------- Changing the state ----------

const layoutOf = (state: GameState): Layout => ({
  train: state.train.map((c) => c.id),
  storage: state.storage.map((c) => c.id),
});

const remember = (state: GameState): readonly Layout[] =>
  [...state.history, layoutOf(state)].slice(-TUNING.undoLimit);

/** Records bests and any newly formed secret pair after the train changes. */
function settle(state: GameState, events: GameEvent[]): Result {
  const report = trainReport(state.train);
  const active = new Set(report.links.flatMap((l) => (l.kind === 'secret' && l.secret ? [l.secret.id] : [])));
  const fresh = SECRET_PAIRS.map((p) => p.id).filter((id) => active.has(id) && !state.pairsFound.includes(id));
  return {
    state: {
      ...state,
      pairsFound: [...state.pairsFound, ...fresh],
      stats: {
        ...state.stats,
        bestRate: Math.max(state.stats.bestRate, report.total),
        longestTrain: Math.max(state.stats.longestTrain, state.train.length),
      },
    },
    events: [...events, ...fresh.map((pair): GameEvent => ({ type: 'discovered', pair }))],
  };
}

function place(state: GameState, source: Source, index: number): Result | null {
  const next = arrange(state, source, index);
  if (!next) return null;
  const delta = trainReport(next.train).total - rateOf(state);

  if ('buy' in source) {
    const price = priceOf(state, source.buy);
    if (!isUnlocked(state, source.buy) || state.coins < price) return null;
    const car = next.train[index] as Car;
    return settle({
      ...state,
      coins: state.coins - price,
      train: next.train,
      storage: next.storage,
      nextId: state.nextId + 1,
      // A swap also moved a car the player owned, so it can be undone like any other move.
      history: next.swapped ? remember(state) : state.history,
    }, [{ type: 'bought', car, delta, stored: false }]);
  }

  if (next.train.every((c, i) => c === state.train[i]) && next.train.length === state.train.length) return null;
  return settle({
    ...state,
    train: next.train,
    storage: next.storage,
    history: remember(state),
    stats: { ...state.stats, moves: state.stats.moves + 1 },
  }, [{ type: 'layout', cause: 'place', delta }]);
}

function buy(state: GameState, kind: CarKind): Result | null {
  if (!isFull(state)) return place(state, { buy: kind }, state.train.length);
  const price = priceOf(state, kind);
  if (!isUnlocked(state, kind) || state.coins < price) return null;
  const car: Car = { id: state.nextId, kind, level: 1 };
  return {
    state: { ...state, coins: state.coins - price, storage: [...state.storage, car], nextId: state.nextId + 1 },
    events: [{ type: 'bought', car, delta: 0, stored: true }],
  };
}

function store(state: GameState, id: number): Result | null {
  const car = state.train.find((c) => c.id === id);
  if (!car) return null;
  return settle({
    ...state,
    train: state.train.filter((c) => c !== car),
    storage: [...state.storage, car],
    history: remember(state),
    stats: { ...state.stats, moves: state.stats.moves + 1 },
  }, [{ type: 'layout', cause: 'store', delta: previewStore(state, id) }]);
}

/** Puts every car back where it was. Cars bought since then stay on the train while there is room. */
function undo(state: GameState): Result | null {
  const last = state.history.at(-1);
  if (!last) return null;
  const all = new Map([...state.train, ...state.storage].map((c) => [c.id, c]));
  const take = (ids: readonly number[]): Car[] => ids.flatMap((id) => {
    const car = all.get(id);
    all.delete(id);
    return car ? [car] : [];
  });
  const train = take(last.train);
  const storage = take(last.storage);
  const wasOnTrain = new Set(state.train.map((c) => c.id));
  for (const car of all.values()) {
    if (wasOnTrain.has(car.id) && train.length < state.slots) train.push(car);
    else storage.push(car);
  }
  return settle(
    { ...state, train, storage, history: state.history.slice(0, -1) },
    [{ type: 'layout', cause: 'undo', delta: trainReport(train).total - rateOf(state) }],
  );
}

function upgrade(state: GameState, id: number, count: 1 | 10 | 'max'): Result | null {
  const quote = previewUpgrade(state, id, count);
  const car = findCar(state, id);
  if (!car || !quote.affordable) return null;
  const level = car.level + quote.levels;
  const raise = (c: Car): Car => (c.id === id ? { ...c, level } : c);
  const milestone = Math.floor(level / TUNING.levelsPerDoubling) * TUNING.levelsPerDoubling;
  return settle({
    ...state,
    coins: state.coins - quote.cost,
    train: state.train.map(raise),
    storage: state.storage.map(raise),
  }, [{
    type: 'upgraded', id, levels: quote.levels, delta: quote.delta,
    milestone: milestone > car.level ? milestone : null,
  }]);
}

function buySlot(state: GameState): Result | null {
  const cost = slotCost(state.slots);
  if (state.slots >= TUNING.maxSlots || state.coins < cost) return null;
  const slots = state.slots + 1;
  return { state: { ...state, coins: state.coins - cost, slots }, events: [{ type: 'slot', slots }] };
}

/** Applies a player action. An action that isn't allowed changes nothing and returns no events. */
export function act(state: GameState, action: Action): Result {
  const run = (): Result | null => {
    switch (action.type) {
      case 'place': return place(state, action.source, action.index);
      case 'buy': return buy(state, action.kind);
      case 'store': return store(state, action.id);
      case 'buySlot': return buySlot(state);
      case 'upgrade': return upgrade(state, action.id, action.count);
      case 'undo': return undo(state);
      case 'startTrip':
        return canStartTrip(state) ? { state: { ...state, tripElapsed: 0 }, events: [{ type: 'departed' }] } : null;
    }
  };
  return run() ?? { state, events: [] };
}

// ---------- Time ----------

function earn(state: GameState, coins: number): GameState {
  return {
    ...state,
    coins: state.coins + coins,
    stats: { ...state.stats, coinsEarned: state.stats.coinsEarned + coins },
  };
}

/** Completes a stop: pays cargo and unlocks cars. */
export function arrive(state: GameState): Result {
  const cargo = cargoNow(state);
  const stop = state.stops + 1;
  return {
    state: { ...earn(state, cargo), stops: stop, tripElapsed: null },
    events: [{ type: 'arrived', stop, cargo, unlocked: CARS.filter((c) => c.unlockStop === stop).map((c) => c.kind) }],
  };
}

/** Runs the game forward while the player is watching. */
export function tick(state: GameState, seconds: number, now: number): Result {
  if (!(seconds > 0)) return { state, events: [] };
  let next = earn(state, rateOf(state) * seconds);
  const events: GameEvent[] = [];
  next = { ...next, lastSeen: now, stats: { ...next.stats, activeSeconds: next.stats.activeSeconds + seconds } };
  if (next.tripElapsed !== null) {
    next = { ...next, tripElapsed: next.tripElapsed + seconds };
    if ((next.tripElapsed ?? 0) >= tripLength(next)) {
      const arrived = arrive(next);
      next = arrived.state;
      events.push(...arrived.events);
    }
  }
  if (!next.goalReached && next.stops >= TUNING.regionGoalStops && next.coins >= TUNING.regionGoalCoins) {
    next = { ...next, goalReached: true };
    events.push({ type: 'goal' });
  }
  return { state: next, events };
}

export interface AwayResult {
  readonly state: GameState;
  /** Real seconds since the train was last seen, before the cap. */
  readonly seconds: number;
  readonly coins: number;
  readonly capped: boolean;
}

/** Pays for time away. Trips stay paused. A clock that moved backward pays nothing. */
export function applyAway(state: GameState, now: number): AwayResult {
  const raw = (now - state.lastSeen) / 1000;
  const seconds = Number.isFinite(raw) && raw > 0 ? raw : 0;
  const coins = rateOf(state) * TUNING.awayRate * Math.min(seconds, TUNING.awayCapSeconds);
  return {
    state: { ...earn(state, coins), lastSeen: now },
    seconds,
    coins,
    capped: seconds > TUNING.awayCapSeconds,
  };
}
