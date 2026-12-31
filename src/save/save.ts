import { CAR, SECRET_PAIRS, type CarKind } from '../content/cars';
import { TUNING } from '../content/tuning';
import { newGame, type Car, type GameState } from '../core/game';

export const SAVE_VERSION = 1;

// A save is { version, game }, where game is GameState without its undo history.
// Add a migration below before changing that shape.

type Migration = (old: Record<string, unknown>) => Record<string, unknown>;

/** migrations[n] turns a version n save into version n + 1. */
const migrations: Record<number, Migration> = {};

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
    return { id: whole(c.id, 'car id', 1), kind: c.kind as CarKind, level: Math.min(whole(c.level, 'car level', 1), TUNING.maxLevel) };
  });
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
  const fresh = newGame(number(game.lastSeen, 'last seen'));
  return {
    ...fresh,
    coins: number(game.coins, 'coins'),
    slots,
    train: train.slice(0, slots),
    // Never drop a car: anything that doesn't fit goes to storage.
    storage: [...storage, ...train.slice(slots)],
    nextId: Math.max(whole(game.nextId, 'next id', 1), ...ids.map((id) => id + 1)),
    stops: whole(game.stops, 'stops'),
    tripElapsed: game.tripElapsed === null ? null : number(game.tripElapsed, 'trip'),
    pairsFound: SECRET_PAIRS.map((p) => p.id).filter((id) => Array.isArray(game.pairsFound) && game.pairsFound.includes(id)),
    goalReached: game.goalReached === true,
    stats: {
      activeSeconds: number(stats.activeSeconds ?? 0, 'stats'),
      coinsEarned: number(stats.coinsEarned ?? 0, 'stats'),
      bestRate: number(stats.bestRate ?? 0, 'stats'),
      longestTrain: number(stats.longestTrain ?? 0, 'stats'),
      moves: number(stats.moves ?? 0, 'stats'),
    },
  };
}

// ---------- Browser storage ----------

export const REAL_KEY = 'long-train-home.save';
export const TEST_KEY = 'long-train-home.test-save';

export type LoadResult =
  | { readonly status: 'new' }
  | { readonly status: 'loaded'; readonly state: GameState }
  /** The save couldn't be read. A copy was kept so nothing is lost. */
  | { readonly status: 'damaged'; readonly reason: string };

export function load(storage: Storage, key: string): LoadResult {
  const text = storage.getItem(key);
  if (text === null) return { status: 'new' };
  try {
    return { status: 'loaded', state: deserialize(text) };
  } catch (error) {
    storage.setItem(`${key}.damaged`, text);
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
