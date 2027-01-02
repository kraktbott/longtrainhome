import { CAR, CARS, SECRET_PAIRS, type CarKind, type CarSpec, type SecretId } from '../content/cars';
import { FIND, FIND_TUNING, type FindId, type PassengerId, type TrinketId } from '../content/finds';
import { NAME_LIMIT } from '../content/looks';
import { ENCOUNTER_TUNING, ROUTE, SCENERY, type EncounterKind, type RouteKind, type SceneryId } from '../content/routes';
import { REQUEST, REQUEST_TUNING, REQUESTS, type RequestId, type RequestSpec } from '../content/requests';
import { SPECIALTIES, SPECIALTY_LEVEL } from '../content/specialties';
import type { StampId } from '../content/stamps';
import { TUNING } from '../content/tuning';
import { WAVE_TUNING } from '../content/waves';
import { copyPrice, quoteUpgrade, slotCost, trainReport, type TrainReport } from './economy';
import { dangerAt, meet, type EncounterReport } from './encounter';
import {
  aboard, collect, drawDecoration, drawFind, EMPTY_COLLECTION, findOdds, perksFor, totalCharm, trinketFits,
  type Collection, type FindResult, type Look, type Odds,
} from './finds';
import { Dice } from './rng';
import { newStamps } from './stamps';

export interface Car {
  readonly id: number;
  readonly kind: CarKind;
  readonly level: number;
  readonly name?: string;
  readonly trinket?: TrinketId;
  /** The id of the specialty it took, once it is experienced enough. */
  readonly specialty?: string;
  readonly look?: Look;
  /** The first repaint has been paid for, so changing it is free. */
  readonly painted?: true;
}

export interface RouteCard {
  readonly kind: RouteKind;
  readonly scenery: SceneryId;
  readonly encounter: EncounterKind | null;
  /** Something the next town would like to see on the way. */
  readonly request: RequestId | null;
}

export interface Trip {
  readonly route: RouteCard;
  readonly elapsed: number;
  /** How the encounter went, once it has happened. */
  readonly encounter: EncounterReport | null;
  /** How many waving passengers have been answered on this trip. */
  readonly greeted: number;
  /** Seconds of this trip spent with the request met. */
  readonly served: number;
  /** The train as it set off, so a request can be packed away afterward. */
  readonly home: readonly number[];
}

interface Layout {
  readonly train: readonly number[];
  readonly storage: readonly number[];
  /** What each car wore, when the step also changed looks. */
  readonly looks?: ReadonlyMap<number, Look | undefined>;
  /** The specialty a car had, when the step changed it. */
  readonly trained?: { readonly id: number; readonly specialty: string | undefined };
}

export interface GameState {
  readonly coins: number;
  readonly slots: number;
  /** Front to back. The engine is not included. */
  readonly train: readonly Car[];
  readonly storage: readonly Car[];
  readonly nextId: number;
  readonly stops: number;
  /** Null on the Slow Line. */
  readonly trip: Trip | null;
  /** The three cards on offer: gentlest first. */
  readonly routes: readonly RouteCard[];
  readonly rerolled: boolean;
  readonly collection: Collection;
  readonly trainName: string;
  /** State of the random generator. */
  readonly seed: number;
  readonly pairsFound: readonly SecretId[];
  readonly goalReached: boolean;
  /** Goals met, oldest first. */
  readonly stamps: readonly StampId[];
  readonly stats: {
    readonly activeSeconds: number;
    readonly coinsEarned: number;
    readonly bestRate: number;
    readonly longestTrain: number;
    readonly moves: number;
    readonly trips: Readonly<Record<RouteKind, number>>;
    readonly encountersWon: number;
    readonly encountersLost: number;
    readonly bestCharm: number;
    readonly requestsServed: number;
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
  /** Takes a specialty, or switches to the other one between trips. */
  | { readonly type: 'specialize'; readonly id: number; readonly specialty: string }
  /** Puts these cars back on the train in this order, as they were before a trip. */
  | { readonly type: 'putBack'; readonly train: readonly number[] }
  /** `route` is a position in `routes`. The gentlest is the default. */
  | { readonly type: 'startTrip'; readonly route?: number }
  | { readonly type: 'reroll' }
  /** Moves a trinket to a car, or takes it off with a null id. */
  | { readonly type: 'equip'; readonly trinket: TrinketId; readonly id: number | null }
  | { readonly type: 'seat'; readonly passenger: PassengerId; readonly on: boolean }
  /** Null removes that part of the look. */
  | { readonly type: 'decorate'; readonly id: number; readonly look: LookPatch }
  | { readonly type: 'copyLook'; readonly id: number }
  | { readonly type: 'skin'; readonly on: boolean }
  | { readonly type: 'buyFind'; readonly find: FindId }
  /** Names a car, or the whole train with a null id. An empty name removes it. */
  | { readonly type: 'rename'; readonly id: number | null; readonly name: string }
  /** Answers a waving passenger. */
  | { readonly type: 'greet' }
  /** A postcard was made. */
  | { readonly type: 'postcard' };

export type LookPatch = { readonly [K in keyof Look]?: Look[K] | null };

export type GameEvent =
  | { readonly type: 'layout'; readonly cause: 'place' | 'store' | 'undo' | 'equip' | 'seat' | 'putBack'; readonly delta: number }
  | { readonly type: 'bought'; readonly car: Car; readonly delta: number; readonly stored: boolean }
  | { readonly type: 'slot'; readonly slots: number }
  | { readonly type: 'upgraded'; readonly id: number; readonly levels: number; readonly delta: number; readonly milestone: number | null }
  | { readonly type: 'specialized'; readonly id: number; readonly delta: number }
  | { readonly type: 'discovered'; readonly pair: SecretId }
  | { readonly type: 'departed'; readonly route: RouteCard }
  | { readonly type: 'rerolled' }
  /** Visitors have arrived. `report` is how it stands now, and can still change. */
  | { readonly type: 'visitors'; readonly report: EncounterReport }
  /** It is decided. */
  | { readonly type: 'encounter'; readonly report: EncounterReport }
  | {
    readonly type: 'arrived'; readonly stop: number; readonly cargo: number; readonly tips: number; readonly unlocked: readonly CarKind[];
    readonly route: RouteKind; readonly find: FindResult; readonly bonus: FindResult | null; readonly encounter: EncounterReport | null;
    /** How the request went, with the share of the trip it was met and what it paid. */
    readonly request: { readonly id: RequestId; readonly share: number; readonly coins: number } | null;
    /** How the train stood when it set off, if it has been rearranged for a request since. */
    readonly home: readonly number[] | null;
  }
  | { readonly type: 'styled'; readonly ids: readonly number[]; readonly charm: number }
  | { readonly type: 'collected'; readonly find: FindResult }
  | { readonly type: 'renamed' }
  | { readonly type: 'greeted'; readonly car: Car; readonly tip: number; readonly line: number }
  | { readonly type: 'stamped'; readonly stamps: readonly StampId[] }
  | { readonly type: 'goal' };

export interface Result {
  readonly state: GameState;
  readonly events: readonly GameEvent[];
}

export const lineup = (cars: readonly Car[]) => cars.map((c) => ({ kind: c.kind, type: CAR[c.kind].type }));

export const requestMet = (train: readonly Car[], id: RequestId): boolean => REQUEST[id].met(lineup(train));

type Owner = Pick<GameState, 'train' | 'storage' | 'slots'>;

/** A request this player has the cars for, and isn't already meeting by accident. */
function pickRequest(owner: Owner, dice: Dice, taken: readonly (RequestId | null)[]): RequestId | null {
  const owned = lineup([...owner.train, ...owner.storage]);
  const open = REQUESTS.filter((r) => r.possible(owned, owner.slots) && !taken.includes(r.id) && !requestMet(owner.train, r.id));
  return open.length ? dice.pick(open).id : null;
}

/** Three cards to choose from. Until the third stop they are all Gentle. No card repeats the one it replaces in `old`. */
function dealRoutes(stops: number, dice: Dice, owner: Owner, old: readonly RouteCard[] = []): RouteCard[] {
  const places = SCENERY.map((s) => s.id);
  const kinds: readonly RouteKind[] = stops < ENCOUNTER_TUNING.opensAt ? ['gentle', 'gentle', 'gentle'] : ['gentle', 'scenic', 'wild'];
  // Two towns ask for different things, so there is something to weigh.
  const asked = [0, 1, 2];
  while (asked.length > (stops >= REQUEST_TUNING.fromStop ? REQUEST_TUNING.cards : 0)) asked.splice(asked.indexOf(dice.pick(asked)), 1);
  const asking: (RequestId | null)[] = [];
  const wish = () => { const id = pickRequest(owner, dice, [...asking, ...old.map((c) => c.request)]); asking.push(id); return id; };
  return kinds.map((kind, i) => {
    const scenery = dice.pick(places.filter((p) => p !== old[i]?.scenery));
    places.splice(places.indexOf(scenery), 1);
    return { kind, scenery, encounter: ROUTE[kind].danger > 0 ? dice.pick(ENCOUNTER_KINDS.filter((e) => e !== old[i]?.encounter)) : null, request: asked.includes(i) ? wish() : null };
  });
}

/** Fresh cards for a save that has none. */
export function deal(stops: number, seed: number, owner: Owner): { readonly routes: readonly RouteCard[]; readonly seed: number } {
  const dice = new Dice(seed);
  return { routes: dealRoutes(stops, dice, owner), seed: dice.seed };
}

const ENCOUNTER_KINDS: readonly EncounterKind[] = ['bandits', 'storm', 'moths'];

export function newGame(now: number, seed = 1): GameState {
  const dice = new Dice(seed);
  const routes = dealRoutes(0, dice, { train: [], storage: [], slots: TUNING.startSlots });
  return {
    coins: TUNING.startCoins,
    slots: TUNING.startSlots,
    train: [],
    storage: [],
    nextId: 1,
    stops: 0,
    trip: null,
    routes,
    rerolled: false,
    collection: EMPTY_COLLECTION,
    trainName: '',
    seed: dice.seed,
    pairsFound: [],
    goalReached: false,
    stamps: [],
    stats: {
      activeSeconds: 0, coinsEarned: 0, bestRate: 0, longestTrain: 0, moves: 0,
      trips: { gentle: 0, scenic: 0, wild: 0 }, encountersWon: 0, encountersLost: 0, bestCharm: 0, requestsServed: 0,
    },
    lastSeen: now,
    history: [],
  };
}

// ---------- Reading the state ----------

/** Full earnings breakdown with everything aboard counted, for the real train or one being tried out. */
export const reportOf = (state: GameState, train: readonly Car[] = state.train): TrainReport =>
  trainReport(train, perksFor(state.collection, train.length));

export const rateOf = (state: GameState, train: readonly Car[] = state.train): number => reportOf(state, train).total;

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
  if (state.trip !== null || state.train.length === 0) return false;
  return state.stops > 0
    || state.train.length + state.storage.length >= 2
    || state.stats.activeSeconds >= TUNING.firstTripSeconds;
}

/** Length of the trip that is running or comes next. */
export const tripLength = (state: GameState): number => TUNING.firstTripsSeconds[state.stops] ?? TUNING.tripSeconds;

/** Cargo if the train arrived now on this route, before any encounter. */
export const cargoOn = (state: GameState, route: RouteKind): number =>
  rateOf(state) * ROUTE[route].cargoSeconds * (1 + (aboard(state).includes('conductor') ? FIND_TUNING.conductorCargo : 0));

/** Cargo for the trip under way, including how its encounter went. */
export function cargoNow(state: GameState): number {
  const { trip } = state;
  const met = trip?.encounter;
  const share = !met ? 1 : met.won ? 1 + (met.kind === 'bandits' ? ENCOUNTER_TUNING.banditBonus : 0) : 1 - met.lost;
  return cargoOn(state, trip?.route.kind ?? 'gentle') * share;
}

/** What a request pays at today's earnings if it is kept up for this share of the trip. */
export const requestPay = (state: GameState, id: RequestId, route: RouteKind, share = 1): number =>
  rateOf(state) * REQUEST[id].seconds * REQUEST_TUNING.routePay[route] * share;

/** The request being carried, and how it is going. Null without one. */
export function requestNow(state: GameState): { readonly spec: RequestSpec; readonly met: boolean; readonly share: number; readonly coins: number } | null {
  const { trip } = state;
  const id = trip?.route.request;
  if (!trip || !id) return null;
  const share = Math.min(1, trip.served / tripLength(state));
  return { spec: REQUEST[id], met: requestMet(state.train, id), share, coins: requestPay(state, id, trip.route.kind, share) };
}

/** True once a car can take a specialty and hasn't. */
export const canSpecialize = (car: Car): boolean => car.level >= SPECIALTY_LEVEL && !car.specialty && SPECIALTIES[car.kind] !== undefined;

const specialized = (car: Car, specialty: string): Car => ({ ...car, specialty });

/** Change in total coins per second from giving a car this specialty where it stands. */
export const previewSpecialty = (state: GameState, id: number, specialty: string): number =>
  rateOf(state, state.train.map((c) => (c.id === id ? specialized(c, specialty) : c))) - rateOf(state);

/** How a route's encounter would go for the train as it stands. Null if nothing happens there. */
export function scout(state: GameState, route: RouteCard): EncounterReport | null {
  return route.encounter ? meet(state.train, route.encounter, dangerAt(state.stops, ROUTE[route.kind].danger)) : null;
}

export interface Wave {
  /** Who is waving. */
  readonly car: Car;
  readonly tip: number;
  /** Picks what they say. */
  readonly line: number;
}

const wavesSoFar = (state: GameState, trip: Trip): number =>
  state.stops < WAVE_TUNING.fromStop ? 0 : WAVE_TUNING.at.filter((share) => trip.elapsed >= share * tripLength(state)).length;

/** A passenger waiting to be answered, or null. They wait for the rest of the trip. */
export function waving(state: GameState): Wave | null {
  const { trip } = state;
  if (!trip || trip.greeted >= wavesSoFar(state, trip)) return null;
  // Spread out by the trip's own seed, so it is the same after a reload.
  const pick = state.seed + trip.greeted * 7919;
  const car = state.train[pick % Math.max(1, state.train.length)];
  return car ? { car, tip: rateOf(state) * WAVE_TUNING.tipSeconds, line: Math.floor(pick / 64) } : null;
}

export const oddsOn = (state: GameState, route: RouteKind): Odds =>
  findOdds(ROUTE[route].luck, totalCharm(state), state.collection.drought);

export const awayCap = (state: GameState): number =>
  TUNING.awayCapSeconds + (aboard(state).includes('fox') ? FIND_TUNING.foxSeconds : 0);

export const repaintCost = (car: Car): number => (car.painted ? 0 : CAR[car.kind].price * FIND_TUNING.repaintShare);

/** Basic colors cost a little the first time. Everything found is free. */
const needsPaint = (look: LookPatch, car: Car): boolean =>
  !car.painted && ((look.paint != null && look.paint !== 'aurora') || (look.accent != null && (look.paint ?? car.look?.paint) !== 'aurora'));

/** What it would cost to give every car on the train this car's look. */
export function copyLookCost(state: GameState, id: number): number {
  const look = state.train.find((c) => c.id === id)?.look;
  return look ? state.train.reduce((sum, c) => sum + (c.id !== id && needsPaint(look, c) ? repaintCost(c) : 0), 0) : 0;
}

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
      delta: rateOf(state, next.train) - before,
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
  return rateOf(state, state.train.filter((c) => c.id !== id)) - rateOf(state);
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
    delta: rateOf(state, upgraded) - rateOf(state),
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
  const report = reportOf(state);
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
        bestCharm: Math.max(state.stats.bestCharm, totalCharm(state)),
      },
    },
    events: [...events, ...fresh.map((pair): GameEvent => ({ type: 'discovered', pair }))],
  };
}

function place(state: GameState, source: Source, index: number): Result | null {
  const next = arrange(state, source, index);
  if (!next) return null;
  const delta = rateOf(state, next.train) - rateOf(state);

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
    if (!car) return [];
    if (last.trained?.id === id) {
      const untrained = { ...car };
      delete (untrained as { specialty?: string }).specialty;
      return [last.trained.specialty ? specialized(untrained, last.trained.specialty) : untrained];
    }
    if (!last.looks?.has(id)) return [car];
    const before: Car = { ...car };
    const look = last.looks.get(id);
    if (!look) delete (before as { look?: Look }).look;
    return [look ? { ...before, look } : before];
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
    [{ type: 'layout', cause: 'undo', delta: rateOf(state, train) - rateOf(state) }],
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

/** The most this specialty could add if the car were moved to its best place. It says how much, never where. */
export function bestSpecialtySpot(state: GameState, id: number, specialty: string): number {
  const car = state.train.find((c) => c.id === id);
  if (!car) return 0;
  const rest = state.train.filter((c) => c !== car);
  const rates = state.train.map((_, i) => rateOf(state, [...rest.slice(0, i), specialized(car, specialty), ...rest.slice(i)]));
  return Math.max(...rates) - rateOf(state);
}

function specialize(state: GameState, id: number, specialty: string): Result | null {
  const car = findCar(state, id);
  if (!car || car.level < SPECIALTY_LEVEL || car.specialty === specialty || !SPECIALTIES[car.kind]?.some((s) => s.id === specialty)) return null;
  // The first choice can be made any time. Changing it waits for a stop, so each trip is a small commitment.
  if (car.specialty && state.trip) return null;
  const delta = previewSpecialty(state, id, specialty);
  const history = [...state.history, { ...layoutOf(state), trained: { id, specialty: car.specialty } }].slice(-TUNING.undoLimit);
  return settle({ ...everyCar(state, (c) => (c.id === id ? specialized(c, specialty) : c)), history }, [{ type: 'specialized', id, delta }]);
}

/** Restores an earlier order. Cars bought since keep their place at the back while there is room. */
function putBack(state: GameState, ids: readonly number[]): Result | null {
  const all = [...state.train, ...state.storage];
  const before = ids.flatMap((id) => all.find((c) => c.id === id) ?? []);
  const added = state.train.filter((c) => !ids.includes(c.id));
  const train = [...before, ...added].slice(0, state.slots);
  if (before.length === 0 || (train.length === state.train.length && train.every((c, i) => c === state.train[i]))) return null;
  return settle({ ...state, train, storage: all.filter((c) => !train.includes(c)), history: remember(state) },
    [{ type: 'layout', cause: 'putBack', delta: rateOf(state, train) - rateOf(state) }]);
}

function buySlot(state: GameState): Result | null {
  const cost = slotCost(state.slots);
  // Empty slots earn nothing, so another one can only ever be a mistake.
  if (state.slots >= TUNING.maxSlots || state.coins < cost || !isFull(state)) return null;
  const slots = state.slots + 1;
  return { state: { ...state, coins: state.coins - cost, slots }, events: [{ type: 'slot', slots }] };
}

function startTrip(state: GameState, index: number): Result | null {
  const route = state.routes[index];
  if (!route || !canStartTrip(state)) return null;
  return { state: { ...state, trip: { route, elapsed: 0, encounter: null, greeted: 0, served: 0, home: route.request ? state.train.map((c) => c.id) : [] } }, events: [{ type: 'departed', route }] };
}

/** New scenery and encounters, once per trip. Danger and rewards stay the same. */
function reroll(state: GameState): Result | null {
  if (state.rerolled || state.trip) return null;
  const dice = new Dice(state.seed);
  return { state: { ...state, routes: dealRoutes(state.stops, dice, state, state.routes), rerolled: true, seed: dice.seed }, events: [{ type: 'rerolled' }] };
}

const everyCar = (state: GameState, change: (car: Car) => Car): GameState =>
  ({ ...state, train: state.train.map(change), storage: state.storage.map(change) });

function equip(state: GameState, trinket: TrinketId, id: number | null): Result | null {
  if (!state.collection.found[trinket]) return null;
  const holder = [...state.train, ...state.storage].find((c) => c.trinket === trinket)?.id ?? null;
  const car = id === null ? null : findCar(state, id);
  if (holder === id || (id !== null && (!car || !trinketFits(trinket, car)))) return null;
  const next = everyCar(state, (c) => {
    if (c.id === id) return { ...c, trinket };
    if (c.id !== holder) return c;
    const bare = { ...c };
    delete (bare as { trinket?: TrinketId }).trinket;
    return bare;
  });
  return settle(next, [{ type: 'layout', cause: 'equip', delta: rateOf(next) - rateOf(state) }]);
}

/** Boarding on a full train takes the last seat from whoever has it. */
function seat(state: GameState, passenger: PassengerId, on: boolean): Result | null {
  const seated = aboard(state);
  if (!state.collection.found[passenger] || seated.includes(passenger) === on) return null;
  const others = seated.filter((p) => p !== passenger);
  const seats = Math.floor(state.train.length / FIND_TUNING.carsPerSeat);
  if (on && seats === 0) return null;
  const passengers = on ? [...others.slice(0, seats - 1), passenger] : others;
  const next = { ...state, collection: { ...state.collection, passengers } };
  return settle(next, [{ type: 'layout', cause: 'seat', delta: rateOf(next) - rateOf(state) }]);
}

/** A found decoration can be worn by any number of cars. Basic colors are open to everyone. */
function ownsLook(state: GameState, look: LookPatch): boolean {
  const finds = [look.roof, look.trim, look.paint === 'aurora' ? look.paint : null];
  return finds.every((id) => id == null || Boolean(state.collection.found[id]));
}

function dress(car: Car, patch: LookPatch): Car {
  const look = Object.fromEntries(Object.entries({ ...car.look, ...patch }).filter(([, v]) => v != null)) as Look;
  const dressed: Car = { ...car, look };
  if (Object.keys(look).length === 0) delete (dressed as { look?: Look }).look;
  return needsPaint(patch, car) ? { ...dressed, painted: true } : dressed;
}

function decorate(state: GameState, id: number, look: LookPatch): Result | null {
  const car = findCar(state, id);
  if (!car || !ownsLook(state, look)) return null;
  const cost = needsPaint(look, car) ? repaintCost(car) : 0;
  if (cost > state.coins) return null;
  const next = { ...everyCar(state, (c) => (c.id === id ? dress(c, look) : c)), coins: state.coins - cost };
  return settle(next, [{ type: 'styled', ids: [id], charm: totalCharm(next) - totalCharm(state) }]);
}

function copyLook(state: GameState, id: number): Result | null {
  const source = state.train.find((c) => c.id === id)?.look;
  const cost = copyLookCost(state, id);
  if (!source || cost > state.coins) return null;
  const whole: LookPatch = { paint: null, accent: null, roof: null, trim: null, ...source };
  const looks = new Map(state.train.map((c) => [c.id, c.look]));
  const next = {
    ...state, coins: state.coins - cost, train: state.train.map((c) => (c.id === id ? c : dress(c, whole))),
    history: [...state.history, { ...layoutOf(state), looks }].slice(-TUNING.undoLimit),
  };
  return settle(next, [{ type: 'styled', ids: state.train.map((c) => c.id), charm: totalCharm(next) - totalCharm(state) }]);
}

function wearSkin(state: GameState, on: boolean): Result | null {
  if (!state.collection.found.moonlight || state.collection.moonlight === on) return null;
  const next = { ...state, collection: { ...state.collection, moonlight: on } };
  return settle(next, [{ type: 'styled', ids: [], charm: totalCharm(next) - totalCharm(state) }]);
}

/** Stardust buys anything still missing. */
function buyFind(state: GameState, id: FindId): Result | null {
  const price = FIND_TUNING.dustPrice[FIND[id].rarity];
  if (state.collection.found[id] || state.collection.stardust < price) return null;
  const { collection, result } = collect({ ...state.collection, stardust: state.collection.stardust - price }, id, state.train.length);
  return settle({ ...state, collection }, [{ type: 'collected', find: result }]);
}

function rename(state: GameState, id: number | null, text: string): Result | null {
  const name = text.replace(/\s+/g, ' ').trim().slice(0, NAME_LIMIT);
  if (id === null) return name === state.trainName ? null : { state: { ...state, trainName: name }, events: [{ type: 'renamed' }] };
  const car = findCar(state, id);
  if (!car || (car.name ?? '') === name) return null;
  const next = everyCar(state, (c) => {
    if (c.id !== id) return c;
    const named = { ...c, name };
    if (!name) delete (named as { name?: string }).name;
    return named;
  });
  return { state: next, events: [{ type: 'renamed' }] };
}

function greet(state: GameState): Result | null {
  const wave = waving(state);
  if (!wave || !state.trip) return null;
  return {
    state: { ...earn(state, wave.tip), trip: { ...state.trip, greeted: state.trip.greeted + 1 } },
    events: [{ type: 'greeted', ...wave }],
  };
}

/** Hands out any stamps the last change earned. */
function stamp({ state, events }: Result): Result {
  const stamps = events.length ? newStamps(state) : [];
  if (stamps.length === 0) return { state, events };
  return { state: { ...state, stamps: [...state.stamps, ...stamps] }, events: [...events, { type: 'stamped', stamps }] };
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
      case 'specialize': return specialize(state, action.id, action.specialty);
      case 'putBack': return putBack(state, action.train);
      case 'startTrip': return startTrip(state, action.route ?? 0);
      case 'reroll': return reroll(state);
      case 'equip': return equip(state, action.trinket, action.id);
      case 'seat': return seat(state, action.passenger, action.on);
      case 'decorate': return decorate(state, action.id, action.look);
      case 'copyLook': return copyLook(state, action.id);
      case 'skin': return wearSkin(state, action.on);
      case 'buyFind': return buyFind(state, action.find);
      case 'rename': return rename(state, action.id, action.name);
      case 'greet': return greet(state);
      case 'postcard': return state.stamps.includes('postcard') ? null
        : { state: { ...state, stamps: [...state.stamps, 'postcard'] }, events: [{ type: 'stamped', stamps: ['postcard'] }] };
    }
  };
  return stamp(run() ?? { state, events: [] });
}

// ---------- Time ----------

function earn(state: GameState, coins: number): GameState {
  return {
    ...state,
    coins: state.coins + coins,
    stats: { ...state.stats, coinsEarned: state.stats.coinsEarned + coins },
  };
}

/** Completes a stop: pays cargo, unlocks cars, brings a find, and deals new routes. */
export function arrive(state: GameState): Result {
  // Nobody's tip is lost: anyone not answered leaves it with the cargo.
  const waiting = state.trip ? wavesSoFar(state, state.trip) - state.trip.greeted : 0;
  const tips = Math.max(0, waiting) * rateOf(state) * WAVE_TUNING.tipSeconds;
  const cargo = cargoNow(state);
  const stop = state.stops + 1;
  const kind = state.trip?.route.kind ?? 'gentle';
  const met = state.trip?.encounter ?? null;
  const dice = new Dice(state.seed);
  const cars = state.train.length;

  const id = state.stops === 0 && !state.collection.found[FIND_TUNING.first]
    ? FIND_TUNING.first
    : drawFind(oddsOn(state, kind), met?.kind === 'storm' && met.won, state.collection.found, dice);
  const drawn = collect(state.collection, id, cars);
  const gift = met?.kind === 'moths' && met.won ? collect(drawn.collection, drawDecoration(drawn.collection.found, dice), cars) : null;
  const collection = {
    ...(gift ?? drawn).collection,
    drought: FIND[id].rarity === 'legendary' ? 0 : state.collection.drought + 1,
  };
  const wish = requestNow(state);
  const request = wish && { id: wish.spec.id, share: wish.share, coins: wish.coins };
  const home = state.trip?.home ?? [];
  const moved = putBack(state, home) !== null;
  // Requests are picked as if the train were already put back, so the next one isn't met by accident.
  const routes = dealRoutes(stop, dice, state);
  const next = earn(state, cargo + tips + (request?.coins ?? 0));
  return settle({
    ...next,
    stops: stop, trip: null, collection, routes, rerolled: false, seed: dice.seed,
    stats: { ...next.stats, trips: { ...next.stats.trips, [kind]: next.stats.trips[kind] + 1 }, requestsServed: next.stats.requestsServed + ((request?.share ?? 0) >= REQUEST_TUNING.servedShare ? 1 : 0) },
  }, [{
    type: 'arrived', stop, cargo, tips, route: kind, find: drawn.result, bonus: gift?.result ?? null, encounter: met, request, home: request && moved ? home : null,
    unlocked: CARS.filter((c) => c.unlockStop === stop).map((c) => c.kind),
  }]);
}

/** Resolves the encounter with the train exactly as it stands. */
function meetOnTheWay(state: GameState, trip: Trip): Result {
  const report = scout(state, trip.route);
  if (!report) return { state, events: [] };
  const { stats } = state;
  return {
    state: {
      ...state,
      trip: { ...trip, encounter: report },
      stats: { ...stats, encountersWon: stats.encountersWon + (report.won ? 1 : 0), encountersLost: stats.encountersLost + (report.won ? 0 : 1) },
    },
    events: [{ type: 'encounter', report }],
  };
}

/** Runs the game forward while the player is watching. */
export function tick(state: GameState, seconds: number, now: number): Result {
  if (!(seconds > 0)) return { state, events: [] };
  let next = earn(state, rateOf(state) * seconds);
  const events: GameEvent[] = [];
  next = { ...next, lastSeen: now, stats: { ...next.stats, activeSeconds: next.stats.activeSeconds + seconds } };
  if (next.trip) {
    const length = tripLength(next);
    const { request } = next.trip.route;
    const counted = request && requestMet(next.train, request) ? Math.min(seconds, length - next.trip.elapsed) : 0;
    const trip = { ...next.trip, elapsed: next.trip.elapsed + seconds, served: next.trip.served + Math.max(0, counted) };
    next = { ...next, trip };
    const begins = length * ENCOUNTER_TUNING.at;
    if (!trip.encounter && trip.elapsed - seconds < begins && trip.elapsed >= begins) {
      const report = scout(next, trip.route);
      if (report) events.push({ type: 'visitors', report });
    }
    if (!trip.encounter && trip.elapsed >= begins + ENCOUNTER_TUNING.settleSeconds) {
      const met = meetOnTheWay(next, trip);
      next = met.state;
      events.push(...met.events);
    }
    if (trip.elapsed >= length) {
      const arrived = arrive(next);
      next = arrived.state;
      events.push(...arrived.events);
    }
  }
  if (!next.goalReached && next.stops >= TUNING.regionGoalStops && next.coins >= TUNING.regionGoalCoins) {
    next = { ...next, goalReached: true };
    events.push({ type: 'goal' });
  }
  return stamp({ state: next, events });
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
  const coins = rateOf(state) * TUNING.awayRate * Math.min(seconds, awayCap(state));
  return {
    state: { ...earn(state, coins), lastSeen: now },
    seconds,
    coins,
    capped: seconds > awayCap(state),
  };
}
