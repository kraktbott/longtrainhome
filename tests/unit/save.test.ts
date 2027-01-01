import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { act, newGame, type GameState } from '../../src/core/game';
import { deserialize, load, REAL_KEY, save, SaveError, serialize } from '../../src/save/save';

const sample = (): GameState => {
  let s: GameState = { ...newGame(5000), coins: 1e6, stops: 8 };
  for (const kind of ['tea', 'library', 'music', 'bakery'] as const) s = act(s, { type: 'buy', kind }).state;
  s = act(s, { type: 'store', id: 3 }).state;
  return act(s, { type: 'startTrip' }).state;
};

function memory(): Storage {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
  } as unknown as Storage;
}

describe('round trip', () => {
  test('everything but undo history survives', () => {
    const s = sample();
    expect(deserialize(serialize(s))).toEqual({ ...s, history: [] });
  });
  test('browser storage', () => {
    const store = memory();
    expect(load(store, REAL_KEY)).toEqual({ status: 'new' });
    expect(save(store, REAL_KEY, sample())).toBe(true);
    expect(load(store, REAL_KEY)).toMatchObject({ status: 'loaded' });
  });
});

describe('milestone 2 saves', () => {
  const dressed = (): GameState => ({
    ...sample(), trainName: 'Evening Star', seed: 99,
    train: [{ id: 1, kind: 'tea', level: 3, name: 'Mabel', trinket: 'teapot', painted: true, look: { paint: 'aurora', accent: 'gold', roof: 'lanterns', trim: 'copper' } }],
    storage: [],
    collection: { found: { teapot: 4, aurora: 1, lanterns: 1, copper: 1, fox: 1, chef: 1 }, passengers: ['fox', 'chef'], moonlight: false, stardust: 12, drought: 8 },
    trip: {
      route: { kind: 'wild', scenery: 'birches', encounter: 'bandits' }, elapsed: 120,
      encounter: { kind: 'bandits', danger: 50, defense: 25, won: false, lost: 0.25, targets: [1] },
    },
  });
  test('looks, finds, names, and a trip under way survive', () => {
    expect(deserialize(serialize(dressed()))).toEqual({ ...dressed(), history: [] });
  });
  test('unknown looks and unfound passengers are dropped without losing the save', () => {
    const back = deserialize(serialize(dressed()).replace('"lanterns","trim"', '"hat","trim"').replace('"passengers":["fox","chef"]', '"passengers":["owl","chef"]'));
    expect(back.train[0]?.look).toEqual({ paint: 'aurora', accent: 'gold', trim: 'copper' });
    expect(back.collection.passengers).toEqual(['chef']);
  });
  test('a milestone 1 trip carries on as a Gentle one', () => {
    const s = deserialize(readFileSync('tests/saves/v1-milestone1.json', 'utf8'));
    expect(s.trip).toMatchObject({ route: { kind: 'gentle' }, elapsed: 0 });
    expect(s.routes.map((r) => r.kind)).toEqual(['gentle', 'scenic', 'wild']);
    expect(s.stats.trips.gentle).toBe(9);
  });
  test('the milestone 2 release save loads whole', () => {
    const text = readFileSync('tests/saves/v2-milestone2.json', 'utf8');
    const s = deserialize(text);
    expect(JSON.parse(serialize(s))).toEqual(JSON.parse(text));
    expect(s.train).toHaveLength(9);
    expect(s.trainName).toBe('The Long Way');
  });
});

describe('damaged saves', () => {
  test.each([
    ['not json', 'hello'], ['wrong shape', '[]'], ['future version', '{"version":999,"game":{}}'], ['no game', '{"version":1}'],
    ['unknown car', serialize(sample()).replace('"tea"', '"dragon"')], ['inherited name', serialize(sample()).replace('"tea"', '"toString"')],
    ['negative coins', JSON.stringify({ version: 1, game: { ...sample(), coins: -1 } })],
    ['shared id', serialize(sample()).replace('"id":2', '"id":1')],
  ])('%s is refused', (_, text) => expect(() => deserialize(text)).toThrow(SaveError));

  test('are kept, not thrown away', () => {
    const store = memory();
    store.setItem(REAL_KEY, 'oops');
    expect(load(store, REAL_KEY).status).toBe('damaged');
    expect(store.getItem(`${REAL_KEY}.damaged`)).toBe('oops');
  });
  test('cars beyond the slot count move to storage instead of vanishing', () => {
    const extra = [49, 50].map((id) => ({ id, kind: 'tea' as const, level: 7 }));
    const s = { ...sample(), slots: 3, train: [...sample().train, ...extra] };
    const back = deserialize(serialize(s));
    expect(back.train).toHaveLength(3);
    expect(back.storage).toContainEqual({ id: 50, kind: 'tea', level: 7 });
  });
  test('a browser that refuses to save is reported', () => {
    const full = { setItem: () => { throw new Error('full'); } } as unknown as Storage;
    expect(save(full, REAL_KEY, sample())).toBe(false);
  });
});

test.each(readdirSync('tests/saves'))('released save %s still loads', (file) => {
  const s = deserialize(readFileSync(`tests/saves/${file}`, 'utf8'));
  expect(s.train.length + s.storage.length).toBeGreaterThan(0);
});
