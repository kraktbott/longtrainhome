import { CAR } from '../content/cars';
import {
  FIND, FIND_TUNING as T, FINDS, type FindId, type PassengerId, type Rarity, type RoofId, type TrimId, type TrinketId,
} from '../content/finds';
import type { AccentId, PaintId } from '../content/looks';
import type { Perks } from './economy';
import type { Car, GameState } from './game';
import type { Dice } from './rng';

export interface Look {
  readonly paint?: PaintId;
  readonly accent?: AccentId;
  readonly roof?: RoofId;
  readonly trim?: TrimId;
}

/** Everything found so far. */
export interface Collection {
  /** Rank for trinkets, 1 for everything else. Missing means not found yet. */
  readonly found: Readonly<Partial<Record<FindId, number>>>;
  /** In the order they boarded. Only as many as there are seats take effect. */
  readonly passengers: readonly PassengerId[];
  readonly moonlight: boolean;
  readonly stardust: number;
  /** Trips since the last legendary. */
  readonly drought: number;
}

export const EMPTY_COLLECTION: Collection = { found: {}, passengers: [], moonlight: false, stardust: 0, drought: 0 };

// ---------- Charm ----------

export function carCharm(car: Car): number {
  const { look } = car;
  const paint = look?.paint === 'aurora' ? charmOf('aurora') : look?.paint || look?.accent ? T.paintCharm : 0;
  return paint + (look?.roof ? charmOf(look.roof) : 0) + (look?.trim ? charmOf(look.trim) : 0);
}

function charmOf(id: FindId): number {
  const find = FIND[id];
  return 'charm' in find ? find.charm : 0;
}

/** A colorful train is worth more than one look copied everywhere. */
export const paletteCharm = (train: readonly Car[]): number =>
  T.paletteCharm * Math.max(0, new Set(train.flatMap((c) => c.look?.paint ?? [])).size - 1);

export const totalCharm = (state: GameState): number =>
  state.train.reduce((sum, car) => sum + carCharm(car), 0) + paletteCharm(state.train) + (state.collection.moonlight ? charmOf('moonlight') : 0);

/** From 1 toward 2, and never quite there. */
export const charmBoost = (charm: number): number => 1 + charm / (charm + T.charmHalf);

// ---------- Passengers and trinkets ----------

export const seatsOn = (cars: number): number => Math.floor(cars / T.carsPerSeat);

export const aboard = (state: GameState, cars = state.train.length): readonly PassengerId[] => state.collection.passengers.slice(0, seatsOn(cars));

export const trinketBonus = (rank: number): number => T.trinketRankBonus * rank;

const remembered = new WeakMap<Collection, Map<number, Perks>>();

/** What finds do to earnings, for a train of this many cars. The same object comes back each time, so reports can be cached. */
export function perksFor(collection: Collection, cars: number): Perks {
  const seats = seatsOn(cars);
  let bySeats = remembered.get(collection);
  if (!bySeats) remembered.set(collection, (bySeats = new Map<number, Perks>()));
  let perks = bySeats.get(seats);
  if (!perks) {
    const on = collection.passengers.slice(0, seats);
    const bonus: Partial<Record<TrinketId, number>> = {};
    for (const id of ['teapot', 'fern', 'slippers', 'whistle'] as const) bonus[id] = trinketBonus(collection.found[id] ?? 0);
    perks = { chef: on.includes('chef'), drummer: on.includes('drummer'), trinkets: bonus };
    bySeats.set(seats, perks);
  }
  return perks;
}

export function trinketFits(trinket: TrinketId, car: Car): boolean {
  const find = FIND[trinket];
  return find.kind === 'trinket' && find.fits === CAR[car.kind].type;
}

// ---------- Odds ----------

export type Odds = Readonly<Record<Rarity, number>>;

export function findOdds(luck: number, charm: number, drought: number): Odds {
  if (drought >= T.droughtLimit) return { common: 0, uncommon: 0, rare: 0, legendary: 1 };
  const boost = luck * charmBoost(charm);
  const { uncommon } = T.odds;
  const rare = T.odds.rare * boost;
  const legendary = T.odds.legendary * boost;
  return { common: 1 - uncommon - rare - legendary, uncommon, rare, legendary };
}

type Found = Collection['found'];

/** Owned already, with no rank left to gain. */
const spent = (found: Found, id: FindId): boolean => {
  const rank = found[id] ?? 0;
  return FIND[id].kind === 'trinket' && id !== 'owl' ? rank >= T.maxRank : rank > 0;
};

export function drawFind(odds: Odds, atLeastUncommon: boolean, found: Found, dice: Dice): FindId {
  let at = dice.next();
  let rarity: Rarity = 'common';
  for (const r of ['legendary', 'rare', 'uncommon'] as const) {
    if (at < odds[r]) {
      rarity = r;
      break;
    }
    at -= odds[r];
  }
  if (rarity === 'common' && atLeastUncommon) rarity = 'uncommon';
  return dice.pick(FINDS.filter((f) => f.rarity === rarity).flatMap((f) => Array<FindId>(spent(found, f.id) ? 1 : T.freshWeight).fill(f.id)));
}

/** The moths' gift: a common or uncommon decoration, and a new one while any is missing. */
export function drawDecoration(found: Found, dice: Dice): FindId {
  const { uncommon } = T.odds;
  const rarity: Rarity = dice.next() < uncommon ? 'uncommon' : 'common';
  const all = FINDS.filter((f) => f.kind === 'roof' || f.kind === 'trim');
  const missing = all.filter((f) => !found[f.id]);
  const pool = missing.length ? missing : all;
  const wanted = pool.filter((f) => f.rarity === rarity);
  return dice.pick(wanted.length ? wanted : pool).id;
}

export interface FindResult {
  readonly id: FindId;
  readonly outcome: 'new' | 'rank' | 'stardust';
  /** The new rank, or the stardust gained. */
  readonly amount: number;
}

/** Adds a find, turning duplicates into ranks or stardust. */
export function collect(collection: Collection, id: FindId, cars: number): { readonly collection: Collection; readonly result: FindResult } {
  const find = FIND[id];
  const rank = collection.found[id] ?? 0;
  if (rank === 0) {
    const passengers = find.kind === 'passenger' && collection.passengers.length < seatsOn(cars)
      ? [...collection.passengers, find.id]
      : collection.passengers;
    return {
      collection: { ...collection, found: { ...collection.found, [id]: 1 }, passengers, moonlight: collection.moonlight || id === 'moonlight' },
      result: { id, outcome: 'new', amount: 1 },
    };
  }
  if (find.kind === 'trinket' && id !== 'owl' && rank < T.maxRank) {
    return { collection: { ...collection, found: { ...collection.found, [id]: rank + 1 } }, result: { id, outcome: 'rank', amount: rank + 1 } };
  }
  const amount = T.duplicateDust[find.rarity];
  return { collection: { ...collection, stardust: collection.stardust + amount }, result: { id, outcome: 'stardust', amount } };
}
