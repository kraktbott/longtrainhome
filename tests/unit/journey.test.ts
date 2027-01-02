import { describe, expect, test } from 'vitest';
import type { CarKind } from '../../src/content/cars';
import { FIND, FIND_TUNING, FINDS, type FindId, type Rarity } from '../../src/content/finds';
import type { EncounterKind, RouteKind } from '../../src/content/routes';
import { trainReport } from '../../src/core/economy';
import { dangerAt, forecast, guardPower, meet, protection } from '../../src/core/encounter';
import { aboard, carCharm, charmBoost, collect, drawDecoration, drawFind, EMPTY_COLLECTION, findOdds, totalCharm, type Collection } from '../../src/core/finds';
import {
  act, applyAway, awayCap, cargoNow, cargoOn, copyLookCost, newGame, rateOf, repaintCost, scout, tick,
  type Action, type Car, type GameEvent, type GameState,
} from '../../src/core/game';
import { Dice } from '../../src/core/rng';

const cars = (...kinds: (CarKind | Partial<Car>)[]): Car[] =>
  kinds.map((k, i) => ({ id: i + 1, kind: 'tea', level: 1, ...(typeof k === 'string' ? { kind: k } : k) }));
const found = (...ids: FindId[]): Collection => ({ ...EMPTY_COLLECTION, found: Object.fromEntries(ids.map((id) => [id, 1])) });
const game = (train: Car[], over: Partial<GameState> = {}): GameState =>
  ({ ...newGame(0), coins: 1e9, stops: 10, slots: 20, train, nextId: 100, ...over });
const run = (state: GameState, ...actions: Action[]): GameState => actions.reduce((s, a) => act(s, a).state, state);
const travel = (state: GameState, kind: RouteKind, encounter: EncounterKind | null): { half: GameState; end: GameState; events: readonly GameEvent[] } => {
  const ready = { ...state, routes: [{ kind, scenery: 'poppies' as const, encounter, request: null }] };
  // The encounter begins at 90 seconds and is decided 12 seconds later.
  const half = tick(tick(act(ready, { type: 'startTrip' }).state, 90, 1).state, 12, 1).state;
  const { state: end, events } = tick(half, 78, 2);
  return { half, end, events };
};
const arrival = (events: readonly GameEvent[]) => events.find((e) => e.type === 'arrived');

describe('route cards', () => {
  test('all Gentle before the third stop, then one of each, in different places', () => {
    let s = game(cars('tea'), { stops: 1, trip: { route: { kind: 'gentle', scenery: 'poppies', encounter: null, request: null }, elapsed: 179, encounter: null, greeted: 0, served: 0, home: [] } });
    s = tick(s, 1, 0).state;
    expect(s.routes.map((r) => r.kind)).toEqual(['gentle', 'gentle', 'gentle']);
    s = tick(act(s, { type: 'startTrip' }).state, 180, 0).state;
    expect(s.stops).toBe(3);
    expect(s.routes.map((r) => r.kind)).toEqual(['gentle', 'scenic', 'wild']);
    expect(s.routes.map((r) => r.encounter !== null)).toEqual([false, true, true]);
    expect(new Set(s.routes.map((r) => r.scenery)).size).toBe(3);
  });
  test('one free reroll per trip, which never changes the kinds on offer', () => {
    const s = travel(game(cars('tea')), 'gentle', null).end;
    const first = act(s, { type: 'reroll' });
    expect(first.state.routes.map((r) => r.kind)).toEqual(s.routes.map((r) => r.kind));
    expect(first.state.routes).not.toEqual(s.routes);
    expect(act(first.state, { type: 'reroll' }).events).toEqual([]);
    for (let seed = 1; seed < 100; seed += 1) {
      const shuffled = act({ ...s, seed }, { type: 'reroll' }).state.routes;
      shuffled.forEach((r, i) => {
        expect(r.scenery).not.toBe(s.routes[i]?.scenery);
        if (r.encounter) expect(r.encounter).not.toBe(s.routes[i]?.encounter);
      });
    }
    expect(travel(first.state, 'gentle', null).end.rerolled).toBe(false);
  });
  test('the same save always gives the same trip', () => {
    const go = () => travel(game(cars('tea'), { seed: 42 }), 'wild', 'moths');
    expect(go()).toEqual(go());
  });
});

describe('encounters', () => {
  test('danger and guard power follow the design', () => {
    expect(dangerAt(0, 1.6)).toBeCloseTo(12.8);
    expect(guardPower(1)).toBe(10);
    expect(guardPower(3)).toBeCloseTo(14.4);
  });
  test('guards fully cover two slots each way, four with the owl, and half beyond', () => {
    expect(protection(cars('guard', 'tea', 'tea', 'tea', 'tea', 'tea'))).toEqual([10, 10, 10, 5, 5, 5]);
    expect(protection(cars({ kind: 'guard', trinket: 'owl' }, 'tea', 'tea', 'tea', 'tea', 'tea'))).toEqual([10, 10, 10, 10, 10, 5]);
    expect(protection(cars('guard', 'guard'))).toEqual([20, 20]);
  });
  test('bandits go for both ends', () => {
    expect(meet(cars('guard', 'tea', 'tea', 'tea'), 'bandits', 7.5)).toMatchObject({ targets: [1, 4], defense: 7.5, won: true, lost: 0 });
    expect(meet(cars('tea'), 'bandits', 5).targets).toEqual([1]);
  });
  test('storms find the longest stretch without a guard, or the whole train if there is none', () => {
    expect(meet(cars('tea', 'tea', 'tea', 'guard', 'tea', 'tea', 'tea', 'tea'), 'storm', 9).targets).toEqual([7, 8]);
    expect(meet(cars('tea', 'guard', 'tea'), 'storm', 9)).toMatchObject({ targets: [1, 2, 3], defense: 10 });
  });
  test('moths pick the most charming car, and the front one in a tie', () => {
    expect(meet(cars('tea', { look: { trim: 'boxes' } }, { look: { roof: 'snowglobe' } }), 'moths', 1).targets).toEqual([3]);
    expect(meet(cars('tea', 'tea'), 'moths', 1).targets).toEqual([1]);
  });
  test('losses scale with how far short the train falls, up to half', () => {
    expect(meet(cars('tea'), 'storm', 10)).toMatchObject({ defense: 0, won: false, lost: 0.5 });
    const close = meet(cars('guard'), 'storm', 20);
    expect(close.lost).toBe(0.25);
    expect([meet(cars('guard'), 'storm', 10), close, meet(cars('guard'), 'storm', 21)].map(forecast)).toEqual(['safe', 'risky', 'loss']);
    expect(meet([], 'storm', 10)).toMatchObject({ targets: [], lost: 0.5 });
  });
  test('it happens halfway, to the train as it stands then, exactly as scouted', () => {
    const s = game(cars('tea', 'guard'));
    const { half, events } = travel(s, 'wild', 'storm');
    expect(half.trip?.encounter).toEqual(scout(s, { kind: 'wild', scenery: 'poppies', encounter: 'storm', request: null }));
    expect(events.map((e) => e.type)).toEqual(['arrived']);
    expect(half.stats.encountersLost).toBe(1);
  });
  test('guards moved or upgraded while visitors linger still count', () => {
    const start = act({ ...game(cars('tea', 'guard')), routes: [{ kind: 'scenic', scenery: 'poppies', encounter: 'storm', request: null }] }, { type: 'startTrip' }).state;
    const { state: here, events } = tick(start, 90, 1);
    expect(events).toMatchObject([{ type: 'visitors', report: { won: false } }]);
    const ready = act(here, { type: 'upgrade', id: 2, count: 10 }).state;
    const { state: after, events: result } = tick(ready, 12, 1);
    expect(result).toMatchObject([{ type: 'encounter', report: { won: true } }]);
    expect(after.stats).toMatchObject({ encountersWon: 1, encountersLost: 0 });
    expect(tick(after, 20, 1).events).toEqual([]);
  });
  test('cargo: Gentle, Wild, a loss, and the bandits’ tip', () => {
    const weak = game(cars('tea'));
    const strong = game(cars('tea', { kind: 'guard', level: 60 }));
    expect(arrival(travel(weak, 'gentle', null).events)?.cargo).toBeCloseTo(60);
    expect(arrival(travel(weak, 'wild', 'storm').events)?.cargo).toBeCloseTo(45);
    expect(arrival(travel(strong, 'wild', 'bandits').events)?.cargo).toBeCloseTo(135);
    expect(arrival(travel(strong, 'scenic', 'storm').events)?.cargo).toBeCloseTo(60);
  });
  test('a beaten storm always leaves something uncommon or better', () => {
    for (let seed = 1; seed < 200; seed += 1) {
      const e = arrival(travel(game(cars({ kind: 'guard', level: 60 }), { seed }), 'scenic', 'storm').events);
      expect(FIND[e?.find.id ?? 'boxes'].rarity).not.toBe('common');
    }
  });
  test('beaten moths add a decoration, and a lost encounter never costs the find', () => {
    const won = arrival(travel(game(cars({ kind: 'guard', level: 60 })), 'scenic', 'moths').events);
    expect(['roof', 'trim']).toContain(FIND[won?.bonus?.id ?? 'teapot'].kind);
    const lost = arrival(travel(game(cars('tea')), 'scenic', 'moths').events);
    expect(lost).toMatchObject({ bonus: null, find: { amount: expect.any(Number) as number } });
  });
});

describe('find odds', () => {
  test('follow the formula', () => {
    expect(findOdds(1, 0, 0)).toEqual({ common: 1 - 0.22 - 0.07 - 0.01, uncommon: 0.22, rare: 0.07, legendary: 0.01 });
    expect(findOdds(2, 100, 0).rare).toBeCloseTo(0.07 * 2 * 1.5);
    expect(charmBoost(1e9)).toBeLessThan(2);
    expect(findOdds(2, 1e9, 0).common).toBeGreaterThan(0.4);
  });
  test('match a large sample, evenly within each rarity', () => {
    const dice = new Dice(7);
    const odds = findOdds(2, 100, 0);
    const n = 60_000;
    const seen: Partial<Record<FindId, number>> = {};
    for (let i = 0; i < n; i += 1) {
      const id = drawFind(odds, false, {}, dice);
      seen[id] = (seen[id] ?? 0) + 1;
    }
    for (const f of FINDS) {
      const expected = odds[f.rarity] / FINDS.filter((x) => x.rarity === f.rarity).length;
      expect(Math.abs((seen[f.id] ?? 0) / n - expected)).toBeLessThan(4 * Math.sqrt(expected / n));
    }
  });
  test('finds that would only become stardust are three times rarer than the rest', () => {
    const dice = new Dice(9);
    let owned = 0;
    for (let i = 0; i < 20_000; i += 1) if (drawFind({ common: 0, uncommon: 1, rare: 0, legendary: 0 }, false, { copper: 1 }, dice) === 'copper') owned += 1;
    expect(owned / 20_000).toBeCloseTo(1 / 10, 1);
  });
  test('the moths bring something new while they can', () => {
    for (let seed = 1; seed < 50; seed += 1) expect(drawDecoration({ boxes: 1, lanterns: 1, copper: 1 }, new Dice(seed))).toBe('snowglobe');
  });
  test('a legendary is certain after 59 trips without one', () => {
    expect(findOdds(1, 0, 58).legendary).toBe(0.01);
    const s = game(cars('tea'), { collection: { ...EMPTY_COLLECTION, drought: 59 } });
    const { end, events } = travel(s, 'gentle', null);
    expect(FIND[arrival(events)?.find.id ?? 'boxes'].rarity).toBe('legendary');
    expect(end.collection.drought).toBe(0);
  });
  test('the first find is always Window Boxes', () => {
    for (let seed = 1; seed < 20; seed += 1) {
      const s = act({ ...game(cars('tea', 'sleeper')), stops: 0, seed }, { type: 'startTrip' }).state;
      expect(arrival(tick(s, 60, 1).events)?.find).toEqual({ id: 'boxes', outcome: 'new', amount: 1 });
    }
  });
});

describe('duplicates and stardust', () => {
  const twice = (id: FindId, rank = 1) => collect({ ...EMPTY_COLLECTION, found: { [id]: rank } }, id, 20).result;
  test('trinkets rank up to five, then become stardust like everything else', () => {
    expect(twice('teapot')).toEqual({ id: 'teapot', outcome: 'rank', amount: 2 });
    expect(twice('teapot', 5)).toEqual({ id: 'teapot', outcome: 'stardust', amount: 1 });
    expect((['lanterns', 'fox', 'owl', 'drummer'] as const).map((id) => twice(id).amount)).toEqual([1, 3, 10, 40]);
  });
  test('stardust buys only what is missing and affordable', () => {
    const s = game(cars('tea'), { collection: { ...found('boxes'), stardust: 30 } });
    expect(act(s, { type: 'buyFind', find: 'boxes' }).state).toBe(s);
    expect(act(s, { type: 'buyFind', find: 'owl' }).state).toBe(s);
    const after = act(s, { type: 'buyFind', find: 'copper' }).state;
    expect(after.collection).toMatchObject({ stardust: 0, found: { copper: 1 } });
  });
});

describe('trinkets and passengers', () => {
  const five = cars('tea', 'sleeper', 'greenhouse', 'bakery', 'library');
  test('a trinket adds 10% per rank to one matching car, and moving it is free', () => {
    const s = game(cars('tea', 'tea'), { collection: { ...EMPTY_COLLECTION, found: { teapot: 3 } } });
    const on = run(s, { type: 'equip', trinket: 'teapot', id: 1 });
    expect(rateOf(on)).toBeCloseTo(2.3);
    const moved = run(on, { type: 'equip', trinket: 'teapot', id: 2 });
    expect(moved.train.map((c) => c.trinket)).toEqual([undefined, 'teapot']);
    expect(run(moved, { type: 'equip', trinket: 'teapot', id: null }).train).toEqual(s.train);
  });
  test('it must be found, and it must fit', () => {
    const s = game(cars('tea', 'sleeper'), { collection: found('teapot') });
    expect(act(s, { type: 'equip', trinket: 'teapot', id: 2 }).events).toEqual([]);
    expect(act(s, { type: 'equip', trinket: 'slippers', id: 2 }).events).toEqual([]);
  });
  test('there is a seat for every five cars, and a shorter train leaves people on the platform', () => {
    const s = game(five, { collection: { ...found('fox', 'conductor'), passengers: ['fox', 'conductor'] } });
    expect(aboard(s)).toEqual(['fox']);
    expect(aboard({ ...s, train: five.slice(1) })).toEqual([]);
    expect(aboard(run(s, { type: 'seat', passenger: 'conductor', on: true }))).toEqual(['conductor']);
    expect(act({ ...s, train: five.slice(1) }, { type: 'seat', passenger: 'fox', on: true }).events).toEqual([]);
  });
  test('the conductor raises cargo and the fox adds an hour away', () => {
    const s = game(five, { collection: { ...found('fox', 'conductor'), passengers: ['conductor'] } });
    expect(cargoOn(s, 'wild')).toBeCloseTo(rateOf(s) * 99);
    const fox = run(s, { type: 'seat', passenger: 'fox', on: true });
    expect(awayCap(fox)).toBe(9 * 3600);
    expect(applyAway(fox, 1e9).coins).toBeCloseTo(rateOf(fox) * 4.5 * 3600);
  });
  test('the chef brings Food cars bonuses from two slots away, and nobody else', () => {
    const perks = { chef: true, drummer: false, trinkets: {} };
    const r = trainReport(cars('tea', 'guard', 'greenhouse', 'guard', 'bakery'), perks);
    expect(r.cars.map((c) => c.neighborBonus)).toEqual([0.25, 0, 0, 0, 0.25]);
    expect(trainReport(cars('sleeper', 'guard', 'tea'), perks).cars[2]?.neighborBonus).toBe(0);
  });
  test('the drummer ends noise complaints', () => {
    const perks = { chef: false, drummer: true, trinkets: {} };
    expect(trainReport(cars('music', 'library', 'workshop'), perks).cars.map((c) => c.neighborBonus)).toEqual([0, 0, 0]);
  });
});

describe('decorating', () => {
  test('the first repaint costs a quarter of the price and adds charm; changes are free', () => {
    const s = game(cars('bakery'));
    expect(repaintCost(s.train[0] as Car)).toBe(1000);
    const once = run(s, { type: 'decorate', id: 1, look: { paint: 'rose' } });
    expect([once.coins, totalCharm(once)]).toEqual([s.coins - 1000, 1]);
    const again = run(once, { type: 'decorate', id: 1, look: { paint: 'sage', accent: 'gold' } });
    expect([again.coins, totalCharm(again)]).toEqual([once.coins, 1]);
  });
  test('painting needs the coins, and finds need finding', () => {
    const s = game(cars('bakery'), { coins: 999 });
    expect(act(s, { type: 'decorate', id: 1, look: { paint: 'rose' } }).state).toBe(s);
    expect(act(s, { type: 'decorate', id: 1, look: { roof: 'lanterns' } }).state).toBe(s);
    expect(act(s, { type: 'decorate', id: 1, look: { paint: 'aurora' } }).state).toBe(s);
  });
  test('charm adds up across the train, and stored cars do not count', () => {
    const s = run(game(cars('tea', 'tea'), { collection: found('boxes', 'snowglobe', 'aurora', 'moonlight') }),
      { type: 'decorate', id: 1, look: { trim: 'boxes', roof: 'snowglobe', paint: 'aurora' } }, { type: 'decorate', id: 2, look: { trim: 'boxes' } }, { type: 'skin', on: true });
    expect(s.train.map(carCharm)).toEqual([22, 2]);
    expect(totalCharm(s)).toBe(64);
    expect(totalCharm(run(s, { type: 'store', id: 1 }))).toBe(42);
  });
  test('copying a look charges only for cars never painted, and can also clear', () => {
    let s = game(cars('tea', 'bakery', 'tea'), { collection: found('boxes', 'lanterns') });
    s = run(s, { type: 'decorate', id: 3, look: { paint: 'plum' } }, { type: 'decorate', id: 1, look: { paint: 'sky', trim: 'boxes' } }, { type: 'decorate', id: 2, look: { roof: 'lanterns' } });
    expect(copyLookCost(s, 1)).toBe(1000);
    const all = run(s, { type: 'copyLook', id: 1 });
    expect(all.train.map((c) => c.look)).toEqual(Array(3).fill({ paint: 'sky', trim: 'boxes' }));
    expect(all.coins).toBe(s.coins - 1000);
  });
  test('names are trimmed and limited', () => {
    const s = run(game(cars('tea')), { type: 'rename', id: 1, name: `  Aunt   Mabel ${'x'.repeat(40)}` }, { type: 'rename', id: null, name: 'The Long Way' });
    expect(s.train[0]?.name).toHaveLength(24);
    expect(s.trainName).toBe('The Long Way');
    expect(run(s, { type: 'rename', id: 1, name: ' ' }).train[0]).toEqual({ id: 1, kind: 'tea', level: 1 });
  });
});

test('every rarity has a price above its duplicate value', () => {
  for (const r of ['common', 'uncommon', 'rare', 'legendary'] as Rarity[]) expect(FIND_TUNING.dustPrice[r]).toBe(FIND_TUNING.duplicateDust[r] * 10);
});

test('cargo shown mid-trip matches what arrival pays', () => {
  const { half, events } = travel(game(cars('tea', 'guard')), 'wild', 'bandits');
  expect(arrival(events)?.cargo).toBeCloseTo(cargoNow(half));
});

test('undo gives every car back its look after copying one to all', () => {
  const s = run(game(cars('tea', 'sleeper', 'tea'), { collection: found('boxes') }), { type: 'decorate', id: 1, look: { paint: 'plum' } }, { type: 'decorate', id: 2, look: { paint: 'sky', trim: 'boxes' } });
  const copied = run(s, { type: 'copyLook', id: 1 });
  expect(copied.train.map((c) => c.look?.paint)).toEqual(['plum', 'plum', 'plum']);
  expect(run(copied, { type: 'undo' }).train.map((c) => c.look)).toEqual(s.train.map((c) => c.look));
});

test('each different paint after the first adds charm', () => {
  const s = run(game(cars('tea', 'sleeper', 'tea')), ...([1, 2, 3] as const).map((id): Action => ({ type: 'decorate', id, look: { paint: id === 3 ? 'plum' : id === 2 ? 'sky' : 'plum' } })));
  expect(totalCharm(s)).toBe(3 + 5);
});
