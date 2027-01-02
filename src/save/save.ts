import { CAR, SECRET_PAIRS, type CarKind } from '../content/cars';
import { FIND, FIND_TUNING, FINDS, type FindId, type PassengerId, type RoofId, type TrimId, type TrinketId } from '../content/finds';
import { ACCENTS, NAME_LIMIT, PAINT, type AccentId, type PaintId } from '../content/looks';
import { ENCOUNTER, ROUTE, SCENERY, type EncounterKind, type RouteKind, type SceneryId } from '../content/routes';
import { REQUEST, type RequestId } from '../content/requests';
import { SPECIALTY_LEVEL, specialtyOf } from '../content/specialties';
import { STAMPS } from '../content/stamps';
import { TUNING } from '../content/tuning';
import type { EncounterReport } from '../core/encounter';
import { EMPTY_COLLECTION, trinketFits, type Collection, type Look } from '../core/finds';
import { deal, newGame, type Car, type GameState, type RouteCard, type Trip } from '../core/game';

export const SAVE_VERSION = 4;

// A save is { version, game }, where game is GameState without its undo history.
// Add a migration below before changing that shape.

type Migration = (old: Record<string, unknown>) => Record<string, unknown>;

/** migrations[n] turns a version n save into version n + 1. */
const migrations: Record<number, Migration> = {
  /** Milestone 2 added routes, finds, and looks. A trip under way becomes a Gentle one. */
  1: (old) => {
    const game = isObject(old.game) ? old.game : {};
    const { tripElapsed, ...rest } = game;
    const fresh = newGame(0, typeof game.lastSeen === 'number' ? Math.floor(game.lastSeen) % 2 ** 32 : 1);
    const trip = typeof tripElapsed === 'number' ? { route: { kind: 'gentle', scenery: 'poppies', encounter: null }, elapsed: tripElapsed, encounter: null, greeted: 0 } : null;
    return { version: 2, game: { ...rest, trip, seed: fresh.seed, routes: [], rerolled: false } };
  },
  /** Milestone 3 added stamps and waving passengers. Stamps already earned arrive with the next change. */
  2: (old) => {
    const game = isObject(old.game) ? old.game : {};
    return { version: 3, game: { ...game, stamps: [], trip: isObject(game.trip) ? { ...game.trip, greeted: 0 } : null } };
  },
  /** Specialties and requests. Cars are old enough to choose right away, and requests come with the next routes. */
  3: (old) => {
    const game = isObject(old.game) ? old.game : {};
    const stats = isObject(game.stats) ? game.stats : {};
    const asks = (r: unknown) => (isObject(r) ? { ...r, request: null } : r);
    return {
      version: 4,
      game: {
        ...game, stats: { ...stats, requestsServed: 0 }, routes: Array.isArray(game.routes) ? game.routes.map(asks) : [],
        trip: isObject(game.trip) ? { ...game.trip, route: asks(game.trip.route), served: 0, home: [] } : null,
      },
    };
  },
};

export function serialize(state: GameState): string {
  const game: Partial<GameState> = { ...state };
  delete (game as { history?: unknown }).history;
  return JSON.stringify({ version: SAVE_VERSION, game });
}

export class SaveError extends Error {}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

function number(v: unknown, name: string, min = 0): number {
  if (typeof v !== 'number' || !Number.isFinite(v) || v < min) throw new SaveError(`Bad value for ${name}`);
  return v;
}

function whole(v: unknown, name: string, min = 0): number {
  const n = number(v, name, min);
  if (!Number.isInteger(n)) throw new SaveError(`Bad value for ${name}`);
  return n;
}

function cars(v: unknown, name: string): Car[] {
  if (!Array.isArray(v)) throw new SaveError(`Bad value for ${name}`);
  return v.map((c: unknown) => {
    if (!isObject(c) || typeof c.kind !== 'string' || !Object.hasOwn(CAR, c.kind)) throw new SaveError(`Unknown car in ${name}`);
    const car: Car = { id: whole(c.id, 'car id', 1), kind: c.kind as CarKind, level: Math.min(whole(c.level, 'car level', 1), TUNING.maxLevel) };
    const worn = look(c.look);
    return {
      ...car,
      ...(typeof c.name === 'string' && c.name ? { name: c.name.slice(0, NAME_LIMIT) } : {}),
      ...(has(FIND, c.trinket) && trinketFits(c.trinket as TrinketId, car) ? { trinket: c.trinket as TrinketId } : {}),
      ...(typeof c.specialty === 'string' && car.level >= SPECIALTY_LEVEL && specialtyOf(car.kind, c.specialty) ? { specialty: c.specialty } : {}),
      ...(Object.keys(worn).length ? { look: worn } : {}),
      ...(c.painted === true ? { painted: true as const } : {}),
    };
  });
}

const has = (table: object, key: unknown): key is string => typeof key === 'string' && Object.hasOwn(table, key);

/** Keeps the parts of a look this version knows, and quietly drops the rest. */
function look(v: unknown): Look {
  if (!isObject(v)) return {};
  return {
    ...(has(PAINT, v.paint) ? { paint: v.paint as PaintId } : {}),
    ...(ACCENTS.some((a) => a.id === v.accent) ? { accent: v.accent as AccentId } : {}),
    ...(has(FIND, v.roof) && FIND[v.roof as FindId].kind === 'roof' ? { roof: v.roof as RoofId } : {}),
    ...(has(FIND, v.trim) && FIND[v.trim as FindId].kind === 'trim' ? { trim: v.trim as TrimId } : {}),
  };
}

function route(v: unknown): RouteCard | null {
  if (!isObject(v) || !has(ROUTE, v.kind) || !SCENERY.some((s) => s.id === v.scenery)) return null;
  return { kind: v.kind as RouteKind, scenery: v.scenery as SceneryId, encounter: has(ENCOUNTER, v.encounter) ? (v.encounter as EncounterKind) : null, request: has(REQUEST, v.request) ? (v.request as RequestId) : null };
}

function trip(v: unknown): Trip | null {
  if (v === null || v === undefined) return null;
  const way = isObject(v) ? route(v.route) : null;
  if (!isObject(v) || !way) throw new SaveError('Bad value for trip');
  const e = v.encounter;
  const met: EncounterReport | null = isObject(e) && has(ENCOUNTER, e.kind) ? {
    kind: e.kind as EncounterKind, danger: number(e.danger, 'danger'), defense: number(e.defense, 'defense'), won: e.won === true,
    lost: Math.min(number(e.lost, 'loss'), 1), targets: Array.isArray(e.targets) ? e.targets.map((t) => whole(t, 'target', 1)) : [],
  } : null;
  return {
    route: way, elapsed: number(v.elapsed, 'trip'), encounter: met, greeted: whole(v.greeted ?? 0, 'greeted'),
    served: number(v.served ?? 0, 'served'), home: Array.isArray(v.home) ? v.home.map((id) => whole(id, 'home', 1)) : [],
  };
}

function collection(v: unknown): Collection {
  if (!isObject(v)) return EMPTY_COLLECTION;
  const counts = isObject(v.found) ? v.found : {};
  const found = Object.fromEntries(FINDS.filter((f) => counts[f.id] !== undefined)
    .map((f) => [f.id, Math.min(whole(counts[f.id], f.name, 1), FIND_TUNING.maxRank)])) as Collection['found'];
  const passengers = Array.isArray(v.passengers) ? v.passengers : [];
  return {
    found,
    passengers: FINDS.filter((f) => f.kind === 'passenger' && found[f.id] && passengers.includes(f.id))
      .sort((a, b) => passengers.indexOf(a.id) - passengers.indexOf(b.id)).map((f) => f.id as PassengerId),
    moonlight: v.moonlight === true && Boolean(found.moonlight),
    stardust: whole(v.stardust ?? 0, 'stardust'),
    drought: whole(v.drought ?? 0, 'drought'),
  };
}

/** Reads any released save version. Throws SaveError if the text isn't a usable save. */
export function deserialize(text: string): GameState {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new SaveError('This is not a Long Train Home save.');
  }
  if (!isObject(data) || typeof data.version !== 'number') throw new SaveError('This is not a Long Train Home save.');
  if (data.version > SAVE_VERSION) throw new SaveError('This save is from a newer version of the game.');
  while (data.version !== SAVE_VERSION) {
    const migrate: Migration | undefined = migrations[data.version as number];
    if (!migrate) throw new SaveError('This save version is not recognized.');
    data = migrate(data as Record<string, unknown>);
    if (!isObject(data)) throw new SaveError('This save could not be updated.');
  }
  const game = (data as Record<string, unknown>).game;
  if (!isObject(game)) throw new SaveError('This save has no train in it.');

  const train = cars(game.train, 'train');
  const storage = cars(game.storage, 'storage');
  const ids = [...train, ...storage].map((c) => c.id);
  if (new Set(ids).size !== ids.length) throw new SaveError('Two cars share an id.');
  const slots = Math.min(whole(game.slots, 'slots', TUNING.startSlots), TUNING.maxSlots);
  const stats = isObject(game.stats) ? game.stats : {};
  const seed = whole(game.seed ?? 1, 'seed');
  const stops = whole(game.stops, 'stops');
  const routes = Array.isArray(game.routes) ? game.routes.map(route).filter((c) => c !== null) : [];
  const fresh = newGame(number(game.lastSeen, 'last seen'), seed);
  const trips = isObject(stats.trips) ? stats.trips : {};
  return {
    ...fresh,
    coins: number(game.coins, 'coins'),
    slots,
    train: train.slice(0, slots),
    // Never drop a car: anything that doesn't fit goes to storage.
    storage: [...storage, ...train.slice(slots)],
    nextId: Math.max(whole(game.nextId, 'next id', 1), ...ids.map((id) => id + 1)),
    stops,
    trip: trip(game.trip),
    ...(routes.length === 3 ? { routes, seed } : deal(stops, seed, { train, storage, slots })),
    rerolled: game.rerolled === true,
    collection: collection(game.collection),
    trainName: typeof game.trainName === 'string' ? game.trainName.slice(0, NAME_LIMIT) : '',
    pairsFound: SECRET_PAIRS.map((p) => p.id).filter((id) => Array.isArray(game.pairsFound) && game.pairsFound.includes(id)),
    goalReached: game.goalReached === true,
    stamps: Array.isArray(game.stamps) ? STAMPS.map((s) => s.id).filter((id) => (game.stamps as unknown[]).includes(id)) : [],
    stats: {
      activeSeconds: number(stats.activeSeconds ?? 0, 'stats'),
      coinsEarned: number(stats.coinsEarned ?? 0, 'stats'),
      bestRate: number(stats.bestRate ?? 0, 'stats'),
      longestTrain: number(stats.longestTrain ?? 0, 'stats'),
      moves: number(stats.moves ?? 0, 'stats'),
      trips: { gentle: number(trips.gentle ?? stops, 'stats'), scenic: number(trips.scenic ?? 0, 'stats'), wild: number(trips.wild ?? 0, 'stats') },
      encountersWon: number(stats.encountersWon ?? 0, 'stats'),
      encountersLost: number(stats.encountersLost ?? 0, 'stats'),
      bestCharm: number(stats.bestCharm ?? 0, 'stats'),
      requestsServed: number(stats.requestsServed ?? 0, 'stats'),
    },
  };
}

// ---------- Browser storage ----------

export const REAL_KEY = 'long-train-home.save';
export const TEST_KEY = 'long-train-home.test-save';

export type LoadResult =
  | { readonly status: 'new' }
  | { readonly status: 'loaded'; readonly state: GameState }
  /** The save couldn't be read, so the backup from the last stop was used. */
  | { readonly status: 'restored'; readonly state: GameState }
  /** The save couldn't be read. A copy was kept so nothing is lost. */
  | { readonly status: 'damaged'; readonly reason: string };

/** Keeps an extra copy if there is room. */
function keep(storage: Storage, key: string, text: string): void {
  try {
    storage.setItem(key, text);
  } catch {
    // No room. The game itself matters more than a copy.
  }
}

/** A second copy, made at each stop, in case the main save is ever damaged. */
export const backUp = (storage: Storage, key: string, state: GameState): void => keep(storage, `${key}.backup`, serialize(state));

export function load(storage: Storage, key: string): LoadResult {
  const text = storage.getItem(key);
  if (text === null) return { status: 'new' };
  try {
    const state = deserialize(text);
    // Before an update changes the save's shape, keep the original.
    if (!text.startsWith(`{"version":${SAVE_VERSION},`)) keep(storage, `${key}.before-v${SAVE_VERSION}`, text);
    return { status: 'loaded', state };
  } catch (error) {
    keep(storage, `${key}.damaged`, text);
    const spare = storage.getItem(`${key}.backup`);
    try {
      if (spare !== null) return { status: 'restored', state: deserialize(spare) };
    } catch {
      // The backup is no better, so report the original problem.
    }
    return { status: 'damaged', reason: error instanceof Error ? error.message : 'Unknown problem' };
  }
}

/** Returns false if the browser refused, for example because storage is full or blocked. */
export function save(storage: Storage, key: string, state: GameState): boolean {
  try {
    storage.setItem(key, serialize(state));
    return true;
  } catch {
    return false;
  }
}
