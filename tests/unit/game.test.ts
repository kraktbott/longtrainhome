import { describe, expect, test } from 'vitest';
import type { CarKind } from '../../src/content/cars';
import { suggest } from '../../src/core/advice';
import {
  act, applyAway, canStartTrip, newGame, previewPlacements, previewStore, previewUpgrade, rateOf, tick, tripLength,
  type Action, type GameState,
} from '../../src/core/game';

const rich = (over: Partial<GameState> = {}): GameState => ({ ...newGame(0), coins: 1e12, stops: 30, slots: 6, ...over });
const run = (state: GameState, ...actions: Action[]): GameState => actions.reduce((s, a) => act(s, a).state, state);
const build = (kinds: CarKind[], over: Partial<GameState> = {}): GameState =>
  run(rich(over), ...kinds.map((kind): Action => ({ type: 'buy', kind })));
const order = (s: GameState) => s.train.map((c) => c.kind);
const owned = (s: GameState) => [...s.train, ...s.storage].map((c) => c.id).sort((a, b) => a - b);

describe('buying', () => {
  test('a new game can afford exactly one Tea Car', () => {
    const { state, events } = act(newGame(0), { type: 'buy', kind: 'tea' });
    expect(state.coins).toBe(0);
    expect(order(state)).toEqual(['tea']);
    expect(events[0]).toMatchObject({ type: 'bought', delta: 1, stored: false });
    expect(act(state, { type: 'buy', kind: 'tea' })).toEqual({ state, events: [] });
  });
  test('locked cars cannot be bought at any price', () => {
    const s = rich({ stops: 3 });
    expect(act(s, { type: 'buy', kind: 'library' }).state).toBe(s);
    expect(act(s, { type: 'place', source: { buy: 'library' }, index: 0 }).state).toBe(s);
    expect(act({ ...s, stops: 4 }, { type: 'buy', kind: 'library' }).events).toHaveLength(1);
  });
  test('a full train sends new cars to storage, and stored cars raise the copy price', () => {
    const s = build(['tea', 'tea'], { slots: 1, coins: 150 });
    expect(order(s)).toEqual(['tea']);
    expect(s.storage).toHaveLength(1);
    expect(s.coins).toBe(0);
  });
  test('slots stop at the maximum', () => {
    const s = rich({ slots: 20 });
    expect(act(s, { type: 'buySlot' }).state).toBe(s);
    const full = { ...build(['tea', 'tea', 'tea']), slots: 3, coins: 50 };
    expect(act(full, { type: 'buySlot' }).state).toMatchObject({ slots: 4, coins: 0 });
  });
});

test('a slot can’t be bought while one is empty', () => {
  const s = rich({ slots: 3 });
  expect(act(s, { type: 'buySlot' }).state).toBe(s);
});

describe('arranging', () => {
  test('dropping inserts and slides the others aside', () => {
    const s = build(['tea', 'sleeper', 'greenhouse', 'bakery']);
    expect(order(run(s, { type: 'place', source: { id: 1 }, index: 2 }))).toEqual(['sleeper', 'greenhouse', 'tea', 'bakery']);
    expect(order(run(s, { type: 'place', source: { id: 4 }, index: 0 }))).toEqual(['bakery', 'tea', 'sleeper', 'greenhouse']);
  });
  test('every preview matches what really happens', () => {
    const s = run(build(['tea', 'library', 'greenhouse', 'music', 'bakery']), { type: 'store', id: 2 });
    for (const source of [{ id: 1 }, { id: 2 }, { id: 4 }, { buy: 'observatory' }, { buy: 'tea' }] as const) {
      const spots = previewPlacements(s, source);
      expect(spots).toHaveLength('buy' in source || source.id === 2 ? 5 : 4);
      for (const spot of spots) {
        const after = act(s, { type: 'place', source, index: spot.index }).state;
        expect(rateOf(after) - rateOf(s)).toBeCloseTo(spot.delta);
      }
    }
    expect(rateOf(run(s, { type: 'store', id: 1 })) - rateOf(s)).toBeCloseTo(previewStore(s, 1));
  });
  test('on a full train an outside car trades places, and nothing is lost', () => {
    const s = build(['tea', 'sleeper', 'greenhouse'], { slots: 2 });
    expect(order(s)).toEqual(['tea', 'sleeper']);
    expect(previewPlacements(s, { id: 3 }).map((p) => p.replaces?.kind)).toEqual(['tea', 'sleeper']);
    const after = run(s, { type: 'place', source: { id: 3 }, index: 0 });
    expect(order(after)).toEqual(['greenhouse', 'sleeper']);
    expect(after.storage.map((c) => c.kind)).toEqual(['tea']);
    expect(order(run(after, { type: 'undo' }))).toEqual(['tea', 'sleeper']);
  });
  test('dropping a car where it already was is not a move', () => {
    const s = build(['tea', 'sleeper']);
    expect(act(s, { type: 'place', source: { id: 1 }, index: 0 })).toEqual({ state: s, events: [] });
  });
  test('impossible drops change nothing', () => {
    const s = build(['tea', 'sleeper']);
    for (const index of [-1, 2, 0.5, 99]) expect(act(s, { type: 'place', source: { id: 1 }, index }).state).toBe(s);
    expect(act(s, { type: 'place', source: { id: 99 }, index: 0 }).state).toBe(s);
    expect(act(s, { type: 'store', id: 99 }).state).toBe(s);
  });
  test('moving, storing, and restoring are free', () => {
    const s = build(['tea', 'sleeper']);
    const after = run(s, { type: 'store', id: 1 }, { type: 'place', source: { id: 1 }, index: 1 }, { type: 'place', source: { id: 1 }, index: 0 });
    expect(after.coins).toBe(s.coins);
  });
});

describe('undo', () => {
  test('walks back moves, keeping levels and later purchases', () => {
    let s = build(['tea', 'sleeper', 'greenhouse']);
    s = run(s, { type: 'place', source: { id: 3 }, index: 0 }, { type: 'store', id: 1 }, { type: 'upgrade', id: 1, count: 10 }, { type: 'buy', kind: 'bakery' });
    const all = owned(s);
    s = run(s, { type: 'undo' });
    expect(order(s)).toEqual(['greenhouse', 'tea', 'sleeper', 'bakery']);
    expect(s.train[1]?.level).toBe(11);
    s = run(s, { type: 'undo' });
    expect(order(s)).toEqual(['tea', 'sleeper', 'greenhouse', 'bakery']);
    expect(owned(s)).toEqual(all);
    expect(act(s, { type: 'undo' }).state).toBe(s);
  });
  test('a purchase that no longer fits goes to storage', () => {
    let s = build(['tea', 'sleeper'], { slots: 2 });
    s = run(s, { type: 'store', id: 1 }, { type: 'buy', kind: 'bakery' }, { type: 'undo' });
    expect(order(s)).toEqual(['tea', 'sleeper']);
    expect(s.storage.map((c) => c.kind)).toEqual(['bakery']);
  });
  test('remembers 20 moves', () => {
    let s = build(['tea', 'sleeper']);
    for (let i = 0; i < 25; i += 1) s = run(s, { type: 'place', source: { id: 1 }, index: (i + 1) % 2 });
    expect(s.history).toHaveLength(20);
  });
});

describe('discoveries', () => {
  test('a secret pair is announced once', () => {
    const first = act(build(['tea']), { type: 'buy', kind: 'library' });
    expect(first.events).toContainEqual({ type: 'discovered', pair: 'nook' });
    const again = run(first.state, { type: 'store', id: 1 });
    expect(act(again, { type: 'place', source: { id: 1 }, index: 0 }).events.map((e) => e.type)).toEqual(['layout']);
  });
});

describe('upgrades', () => {
  test('x10 is all or nothing, max buys what it can, and crossing 25 is a milestone', () => {
    const poor = { ...build(['tea']), coins: 40 };
    expect(act(poor, { type: 'upgrade', id: 1, count: 10 }).events).toEqual([]);
    expect(act(poor, { type: 'upgrade', id: 1, count: 'max' }).state.train[0]?.level).toBe(3);
    const s = run(build(['tea']), { type: 'upgrade', id: 1, count: 10 }, { type: 'upgrade', id: 1, count: 10 });
    const quote = previewUpgrade(s, 1, 10);
    const { state, events } = act(s, { type: 'upgrade', id: 1, count: 10 });
    expect(events[0]).toMatchObject({ milestone: 25, levels: 10, delta: quote.delta });
    expect(rateOf(state) - rateOf(s)).toBeCloseTo(quote.delta);
  });
  test('stored cars can be upgraded without changing earnings', () => {
    const s = run(build(['tea']), { type: 'store', id: 1 });
    expect(act(s, { type: 'upgrade', id: 1, count: 1 }).events[0]).toMatchObject({ delta: 0 });
  });
});

describe('trips', () => {
  test('the first trip waits for a second car or two minutes', () => {
    const one = act(newGame(0), { type: 'buy', kind: 'tea' }).state;
    expect(canStartTrip(one)).toBe(false);
    expect(canStartTrip(tick(one, 120, 0).state)).toBe(true);
    expect(canStartTrip(build(['tea', 'sleeper'], { stops: 0 }))).toBe(true);
    expect(canStartTrip(rich())).toBe(false);
  });
  test('the first two trips are shorter', () => {
    expect([0, 1, 2, 9].map((stops) => tripLength(rich({ stops })))).toEqual([60, 120, 180, 180]);
  });
  test('arrive on time with a minute of earnings and new cars', () => {
    let s = act(build(['tea', 'sleeper'], { stops: 0 }), { type: 'startTrip' }).state;
    const coins = s.coins;
    s = tick(s, 59, 1).state;
    expect(s.stops).toBe(0);
    const { state, events } = tick(s, 1, 2);
    expect(state).toMatchObject({ stops: 1, trip: null });
    expect(events).toMatchObject([{ type: 'arrived', stop: 1, cargo: rateOf(s) * 60, unlocked: ['greenhouse'], find: { id: 'boxes', outcome: 'new' } }]);
    expect(state.coins).toBeCloseTo(coins + rateOf(s) * 120);
  });
  test('only one trip at a time', () => {
    const s = act(build(['tea']), { type: 'startTrip' }).state;
    expect(act(tick(s, 10, 0).state, { type: 'startTrip' }).events).toEqual([]);
  });
  test('reaching the goal is announced once', () => {
    const first = tick(build(['tea']), 1, 0);
    expect(first.events).toEqual([{ type: 'goal' }, { type: 'stamped', stamps: ['gate'] }]);
    expect(tick(first.state, 1, 0).events).toEqual([]);
  });
});

describe('time away', () => {
  const s = build(['tea', 'sleeper']);
  test('half pay, and trips stay paused', () => {
    const onTrip = tick(act(s, { type: 'startTrip' }).state, 60, 0).state;
    const away = applyAway(onTrip, 600_000);
    expect(away.coins).toBeCloseTo(rateOf(s) * 300);
    expect(away.state.trip?.elapsed).toBe(60);
    expect(away.state.lastSeen).toBe(600_000);
  });
  test('stops counting at eight hours', () => {
    const away = applyAway(s, 100 * 3_600_000);
    expect(away.coins).toBeCloseTo(rateOf(s) * 4 * 3600);
    expect(away.capped).toBe(true);
  });
  test.each([['backward', -5_000], ['still', 0], ['broken', NaN]])('a clock that is %s pays nothing', (_, now) => {
    const away = applyAway(s, now);
    expect(away.coins).toBe(0);
    expect(away.state.coins).toBe(s.coins);
  });
  test('bad tick lengths do nothing', () => {
    expect(tick(s, -1, 0).state).toBe(s);
    expect(tick(s, NaN, 0).state).toBe(s);
  });
});

describe('the suggested next step', () => {
  test('covers new cars, slots, upgrades, trips, and nothing', () => {
    expect(suggest(newGame(0))).toMatchObject({ type: 'car', car: { kind: 'tea' } });
    expect(suggest(build(['tea'], { slots: 1 }))).toEqual({ type: 'slot' });
    expect(suggest({ ...build(['tea'], { stops: 0 }), coins: 20 })).toMatchObject({ type: 'upgrade' });
    expect(suggest({ ...build(['tea', 'sleeper'], { stops: 0 }), coins: 0 })).toEqual({ type: 'trip' });
    expect(suggest({ ...newGame(0), coins: 0 })).toBeNull();
  });
});
