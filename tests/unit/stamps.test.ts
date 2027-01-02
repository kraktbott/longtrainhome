import { describe, expect, test } from 'vitest';
import { CARS, type CarKind } from '../../src/content/cars';
import { FINDS } from '../../src/content/finds';
import { STAMPS, type StampId } from '../../src/content/stamps';
import { WAVE_LINES, WAVE_TUNING } from '../../src/content/waves';
import { act, newGame, rateOf, tick, waving, type GameState } from '../../src/core/game';
import { newStamps } from '../../src/core/stamps';

const train = (kinds: readonly CarKind[], level = 1) => kinds.map((kind, i) => ({ id: i + 1, kind, level }));
const game = (kinds: readonly CarKind[], over: Partial<GameState> = {}): GameState =>
  ({ ...newGame(0), coins: 1e6, stops: 9, slots: 20, train: train(kinds), nextId: 100, ...over });
const stats = (over: Partial<GameState['stats']>) => ({ ...newGame(0).stats, ...over });
const all = CARS.filter((c) => c.base > 0).map((c) => c.kind);

describe('stamps', () => {
  const cases: Record<Exclude<StampId, 'postcard'>, [met: GameState, short: GameState]> = {
    company: [game(['tea', 'greenhouse']), game(['tea', 'sleeper'])],
    five: [game([], { stats: stats({ longestTrain: 5 }) }), game([], { stats: stats({ longestTrain: 4 }) })],
    ten: [game([], { stats: stats({ longestTrain: 10 }) }), game([], { stats: stats({ longestTrain: 9 }) })],
    twenty: [game([], { stats: stats({ longestTrain: 20 }) }), game([], { stats: stats({ longestTrain: 19 }) })],
    everything: [game(all), game([...all.slice(1), 'guard'])],
    peace: [game(new Array<CarKind>(10).fill('tea')), game([...new Array<CarKind>(9).fill('tea'), 'music', 'sleeper'])],
    secret: [game([], { pairsFound: ['nook'] as unknown as GameState['pairsFound'] }), game([])],
    secrets: [game([], { pairsFound: ['a', 'b', 'c'] as unknown as GameState['pairsFound'] }), game([], { pairsFound: ['a', 'b'] as unknown as GameState['pairsFound'] })],
    level25: [game([], { storage: train(['tea'], 25) }), game([], { train: train(['tea'], 24) })],
    level75: [game([], { train: train(['tea'], 75) }), game([], { train: train(['tea'], 74) })],
    paint: [game([], { train: [{ id: 1, kind: 'tea', level: 1, look: { paint: 'plum' } }] }), game(['tea'])],
    named: [game([], { trainName: 'Star' }), game([])],
    charm100: [game([], { stats: stats({ bestCharm: 100 }) }), game([], { stats: stats({ bestCharm: 99 }) })],
    charm300: [game([], { stats: stats({ bestCharm: 300 }) }), game([], { stats: stats({ bestCharm: 299 }) })],
    colors: [
      game([], { train: (['plum', 'sky', 'sage', 'rose', 'honey', 'apricot', 'aurora', 'clay'] as never[]).map((paint, i) => ({ id: i + 1, kind: 'tea' as const, level: 1, look: { paint } })) }),
      game([], { train: (['plum', 'plum', 'sage'] as const).map((paint, i) => ({ id: i + 1, kind: 'tea' as const, level: 1, look: { paint } })) }),
    ],
    finds: [owns(8), owns(7)],
    collector: [owns(FINDS.length), owns(FINDS.length - 1)],
    legend: [game([], { collection: { ...newGame(0).collection, found: { drummer: 1 } } }), game([], { collection: { ...newGame(0).collection, found: { owl: 1 } } })],
    cabin: [crew(15), crew(14)],
    guarded: [game([], { stats: stats({ encountersWon: 10 }) }), game([], { stats: stats({ encountersWon: 9 }) })],
    wild: [game([], { stats: stats({ trips: { gentle: 0, scenic: 0, wild: 10 } }) }), game([], { stats: stats({ trips: { gentle: 9, scenic: 9, wild: 9 } }) })],
    talents: [
      game([], { train: train(['tea', 'tea', 'tea', 'tea', 'tea'], 25).map((c) => ({ ...c, specialty: 'trolley' })) }),
      game([], { train: train(['tea', 'tea', 'tea', 'tea', 'tea'], 25).map((c, i) => (i ? { ...c, specialty: 'trolley' } : c)) }),
    ],
    served: [game([], { stats: stats({ requestsServed: 5 }) }), game([], { stats: stats({ requestsServed: 4 }) })],
    stop10: [game([], { stops: 10 }), game([])],
    gate: [game([], { goalReached: true }), game([], { stops: 30 })],
  };
  function owns(n: number): GameState {
    return game([], { collection: { ...newGame(0).collection, found: Object.fromEntries(FINDS.slice(0, n).map((f) => [f.id, 1])) } });
  }
  function crew(cars: number): GameState {
    return game(new Array<CarKind>(cars).fill('tea'), { collection: { ...newGame(0).collection, found: { fox: 1, chef: 1, conductor: 1 }, passengers: ['fox', 'chef', 'conductor'] } });
  }
  test.each(Object.entries(cases))('%s is earned exactly when its goal is met', (id, [met, short]) => {
    expect(newStamps(met)).toContain(id);
    expect(newStamps(short)).not.toContain(id);
  });
  test('each is given once and never taken back', () => {
    const first = act(game(['tea']), { type: 'buy', kind: 'greenhouse' });
    expect(first.events.at(-1)).toEqual({ type: 'stamped', stamps: ['company'] });
    const apart = act(first.state, { type: 'store', id: 1 }).state;
    expect(apart.stamps).toEqual(['company']);
    expect(act(apart, { type: 'undo' }).events.map((e) => e.type)).toEqual(['layout']);
  });
  test('the postcard stamp comes from making one', () => {
    const { state } = act(game(['tea']), { type: 'postcard' });
    expect(state.stamps).toEqual(['postcard']);
    expect(act(state, { type: 'postcard' }).events).toEqual([]);
  });
  test('about twenty, each with its own name', () => {
    expect(STAMPS).toHaveLength(26);
    expect(new Set(STAMPS.map((s) => s.name)).size).toBe(26);
  });
});

describe('waving passengers', () => {
  const trip = (over: Partial<GameState> = {}) => act(game(['tea', 'library', 'bakery'], { stops: 5, ...over }), { type: 'startTrip' }).state;
  const [first = 0, second = 0] = WAVE_TUNING.at.map((share) => share * 180);
  test('the first waves after a while, tips once, and the next waves later', () => {
    const start = trip();
    expect(waving(start)).toBeNull();
    const here = tick(start, first, 1).state;
    const wave = waving(here);
    expect(wave?.tip).toBeCloseTo(rateOf(here) * WAVE_TUNING.tipSeconds);
    const { state, events } = act(here, { type: 'greet' });
    expect(events[0]).toMatchObject({ type: 'greeted', tip: wave?.tip });
    expect(state.coins - here.coins).toBeCloseTo(wave?.tip ?? 0);
    expect(act(state, { type: 'greet' }).events).toEqual([]);
    expect(waving(tick(state, second - first, 2).state)).not.toBeNull();
  });
  test('a tip nobody collected still arrives', () => {
    const before = trip();
    const quiet = tick(before, 180, 1);
    const arrived = quiet.events.find((e) => e.type === 'arrived');
    expect(arrived?.cargo).toBeCloseTo(rateOf(before) * 60);
    expect(arrived?.tips).toBeCloseTo(rateOf(before) * 2 * WAVE_TUNING.tipSeconds);
    expect(quiet.state.coins - before.coins).toBeCloseTo(rateOf(before) * (180 + 60 + 2 * WAVE_TUNING.tipSeconds));
  });
  test('nobody waves on the first two trips, on the Slow Line, or from an empty train', () => {
    expect(waving(tick(trip({ stops: 1 }), 100, 1).state)).toBeNull();
    expect(waving(game(['tea']))).toBeNull();
    expect(waving({ ...tick(trip(), first, 1).state, train: [] })).toBeNull();
  });
  test('every car has something to say', () => {
    for (const c of CARS) expect(WAVE_LINES[c.kind].length).toBeGreaterThanOrEqual(3);
  });
});
