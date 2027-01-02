import { describe, expect, test } from 'vitest';
import type { CarKind } from '../../src/content/cars';
import { REQUEST, REQUEST_TUNING, REQUESTS, type RequestId } from '../../src/content/requests';
import { SPECIALTIES, SPECIALTY_LEVEL } from '../../src/content/specialties';
import { trainReport, type Earner } from '../../src/core/economy';
import { nextHint } from '../../src/core/advice';
import { act, bestSpecialtySpot, canSpecialize, lineup, deal, newGame, previewSpecialty, rateOf, requestMet, requestNow, requestPay, tick, type Action, type Car, type GameState } from '../../src/core/game';

type Made = CarKind | [CarKind, string];
const line = (...kinds: Made[]): (Car & Earner)[] =>
  kinds.map((k, i) => ({ id: i + 1, level: 25, ...(typeof k === 'string' ? { kind: k } : { kind: k[0], specialty: k[1] }) }));
const own = (i: number, ...kinds: Made[]) => trainReport(line(...kinds)).cars[i]?.specialtyBonus;
const gifts = (i: number, ...kinds: Made[]) => trainReport(line(...kinds)).cars[i]?.gifts.map((g) => g.amount);
const game = (train: Car[], over: Partial<GameState> = {}): GameState => ({ ...newGame(0), coins: 1e6, stops: 9, slots: 20, train, nextId: 100, ...over });
const run = (state: GameState, ...actions: Action[]) => actions.reduce((s, a) => act(s, a).state, state);

describe('specialties', () => {
  test('two for every earning car, none for guards, each with its own name', () => {
    expect(SPECIALTIES.guard).toBeUndefined();
    const all = Object.values(SPECIALTIES).flat();
    expect(all).toHaveLength(18);
    expect(new Set(all.map((s) => s.name)).size).toBe(18);
  });
  test('the numbers in the words are the numbers in the rules', () => {
    for (const s of Object.values(SPECIALTIES).flat()) {
      const said = [...s.text.matchAll(/(\d+)%/g)].map((m) => Number(m[1]));
      const real = [s.own, s.first, s.last, s.row, s.near?.each, s.without?.bonus, s.aboard?.each, s.kinds, s.gift?.each].filter((n) => n !== undefined).map((n) => Math.round(n * 100));
      expect(said, s.name).toEqual(real);
    }
  });
  test('steady ones work anywhere', () => {
    expect(own(0, ['sleeper', 'soundproof'])).toBeCloseTo(0.2);
    expect(trainReport(line(['sleeper', 'soundproof'])).total).toBeCloseTo(trainReport(line('sleeper')).total * 1.2);
  });
  test('Front Garden only as the first car', () => {
    expect(own(0, ['greenhouse', 'porch'], 'tea')).toBeCloseTo(1.2);
    expect(own(1, 'tea', ['greenhouse', 'porch'])).toBe(0);
  });
  test('a Headliner wants the stage alone', () => {
    expect(own(0, ['music', 'headliner'], 'tea', 'tea', 'workshop')).toBeCloseTo(0.35);
    expect(own(0, ['music', 'headliner'], 'tea', 'workshop')).toBe(0);
  });
  test('Clear Skies only as the last car', () => {
    expect(own(1, 'tea', ['observatory', 'clear'])).toBeCloseTo(0.7);
    expect(own(0, ['observatory', 'clear'], 'tea')).toBe(0);
  });
  test('rows count other kinds of the same type, unbroken', () => {
    expect(own(1, 'library', ['sleeper', 'bunkhouse'], 'observatory', 'library', 'tea', 'library')).toBeCloseTo(0.6);
    expect(own(0, ['library', 'reading'], 'library', 'library')).toBe(0);
  });
  test('nearby, aboard, and kinds', () => {
    expect(own(2, 'library', 'tea', ['aquarium', 'lagoon'], 'sleeper', 'sleeper', 'sleeper')).toBeCloseTo(0.6);
    expect(own(0, ['bakery', 'market'], ...new Array<CarKind>(7).fill('aquarium'))).toBeCloseTo(0.3);
    expect(own(0, ['library', 'archive'], 'library', 'tea', 'sleeper', 'guard')).toBeCloseTo(0.06);
  });
  test('gifts reach as far as they say, and never the same kind', () => {
    expect(gifts(2, ['tea', 'cocoa'], 'tea', 'library', ['tea', 'trolley'])).toEqual([0.2, 0.15]);
    expect(gifts(3, ['tea', 'cocoa'], 'tea', 'tea', 'library')).toEqual([]);
    expect(gifts(1, ['tea', 'trolley'], 'tea')).toEqual([]);
  });
  test('Soundproof Walls end the complaints on both sides', () => {
    expect(trainReport(line('music', 'sleeper')).links[0]?.effect).toBeLessThan(0);
    expect(trainReport(line('music', ['sleeper', 'soundproof'], 'music')).links.filter((l) => l.effect < 0)).toEqual([]);
  });
  test('one that does not belong to the car does nothing', () => expect(own(0, ['tea', 'porch'])).toBe(0));
});

describe('choosing a specialty', () => {
  const ready = game(line('tea', 'library'), { routes: deal(0, 1, game([])).routes });
  test('from level 25, with the promised change in income', () => {
    const young = game([{ id: 1, kind: 'tea', level: SPECIALTY_LEVEL - 1 }]);
    expect(act(young, { type: 'specialize', id: 1, specialty: 'trolley' }).state).toBe(young);
    expect(canSpecialize({ id: 1, kind: 'guard', level: 90 })).toBe(false);
    const promised = previewSpecialty(ready, 1, 'trolley');
    const { state, events } = act(ready, { type: 'specialize', id: 1, specialty: 'trolley' });
    expect(events[0]).toEqual({ type: 'specialized', id: 1, delta: promised });
    expect(rateOf(state) - rateOf(ready)).toBeCloseTo(promised);
    expect(state.coins).toBe(ready.coins);
  });
  test('another car\'s specialty is refused', () => expect(act(ready, { type: 'specialize', id: 1, specialty: 'archive' }).state).toBe(ready));
  test('the first choice can be made on a trip, but changing waits for a stop', () => {
    const chosen = run(ready, { type: 'startTrip' }, { type: 'specialize', id: 1, specialty: 'trolley' });
    expect(chosen.train[0]?.specialty).toBe('trolley');
    expect(act(chosen, { type: 'specialize', id: 1, specialty: 'cocoa' }).state).toBe(chosen);
    expect(run({ ...chosen, trip: null }, { type: 'specialize', id: 1, specialty: 'cocoa' }).train[0]?.specialty).toBe('cocoa');
  });
  test('undo takes back a choice before it takes back an earlier move', () => {
    const moved = run(ready, { type: 'place', source: { id: 1 }, index: 1 });
    const chosen = run(moved, { type: 'specialize', id: 1, specialty: 'trolley' });
    const once = run(chosen, { type: 'undo' });
    expect(once.train).toEqual(moved.train);
    expect(run(once, { type: 'undo' }).train).toEqual(ready.train);
    const switched = run(chosen, { type: 'specialize', id: 1, specialty: 'cocoa' }, { type: 'undo' });
    expect(switched.train).toEqual(chosen.train);
  });
  test('the promise for its best place can be kept by moving it', () => {
    const s = game(line('tea', 'library', 'greenhouse', 'music', 'bakery'));
    const most = bestSpecialtySpot(s, 3, 'porch');
    const tries = [0, 1, 2, 3, 4].map((index) => rateOf(run(s, { type: 'specialize', id: 3, specialty: 'porch' }, { type: 'place', source: { id: 3 }, index })) - rateOf(s));
    expect(Math.max(...tries)).toBeCloseTo(most);
    expect(s.train.every((c) => !c.specialty)).toBe(true);
  });
  test('it goes into storage and comes back with the car', () => {
    const stored = run(ready, { type: 'specialize', id: 1, specialty: 'trolley' }, { type: 'store', id: 1 });
    expect(stored.storage[0]?.specialty).toBe('trolley');
    expect(run(stored, { type: 'undo' }).train[0]?.specialty).toBe('trolley');
  });
});

describe('requests', () => {
  const cases: Record<RequestId, [met: CarKind[], short: CarKind[]]> = {
    snack: [['library', 'tea', 'sleeper'], ['library', 'sleeper', 'tea']],
    picnic: [['guard', 'tea', 'bakery', 'tea'], ['tea', 'bakery', 'guard', 'tea']],
    garden: [['greenhouse', 'tea', 'aquarium'], ['greenhouse']],
    parade: [['music', 'workshop', 'tea'], ['tea', 'music', 'workshop']],
    bookends: [['tea', 'library', 'tea'], ['tea']],
    sampler: [['tea', 'library', 'music', 'aquarium'], ['tea', 'library', 'music', 'guard', 'aquarium']],
    nap: [['library', 'sleeper', 'library', 'observatory'], ['library', 'sleeper', 'library', 'tea', 'library']],
    hush: [['library', 'sleeper', 'tea', 'music', 'music'], ['library', 'sleeper', 'music', 'music', 'tea']],
    mixed: [['tea', 'library', 'tea', 'library', 'tea', 'music', 'guard', 'tea'], ['tea', 'library', 'tea', 'library', 'tea', 'music', 'guard']],
  };
  test.each(Object.entries(cases))('%s', (id, [met, short]) => {
    expect(requestMet(line(...met), id as RequestId)).toBe(true);
    expect(requestMet(line(...short), id as RequestId)).toBe(false);
    expect(REQUEST[id as RequestId].met([])).toBe(false);
    for (const t of [short, []]) expect(REQUEST[id as RequestId].status(lineup(line(...t)))).toMatch(/\w/);
  });
  test('what is missing is said in a few words', () => {
    const says = (id: RequestId, ...kinds: CarKind[]) => REQUEST[id].status(lineup(line(...kinds)));
    expect(says('nap', 'library', 'sleeper', 'tea', 'library')).toBe('2 of 4');
    expect(says('parade', 'tea', 'music')).toBe('1 of 2');
    expect(says('hush', 'library', 'music', 'library', 'music')).toBe('3 touching');
    expect(says('mixed', 'library', 'music', 'tea')).toBe('3 of 8 cars');
  });
  test('whatever is called possible can really be arranged', () => {
    // Every order of small mixed sets is tried, so a promise the cars cannot keep would show.
    const orders = (cars: Car[], n: number): Car[][] => (n === 0 ? [[]] : cars.flatMap((c) => orders(cars.filter((x) => x !== c), n - 1).map((rest) => [c, ...rest])));
    const pools: CarKind[][] = [['tea', 'library', 'sleeper', 'music', 'workshop'], ['tea', 'bakery', 'tea', 'greenhouse', 'aquarium'], ['library', 'library', 'sleeper', 'observatory', 'music'], ['tea', 'sleeper', 'greenhouse', 'music', 'guard']];
    for (const kinds of pools) {
      const cars = line(...kinds);
      const every = [1, 2, 3, 4, 5].flatMap((n) => orders(cars, n));
      for (const r of REQUESTS) {
        if (r.possible(cars.map((c) => ({ kind: c.kind, type: ({ tea: 'food', bakery: 'food', library: 'quiet', sleeper: 'quiet', observatory: 'quiet', music: 'lively', workshop: 'lively', greenhouse: 'nature', aquarium: 'nature', guard: 'neutral' } as const)[c.kind] })), 5)) {
          expect(every.some((t) => requestMet(t, r.id)), `${r.id} with ${kinds.join()}`).toBe(true);
        }
      }
    }
  });
  test('two different ones from the fifth stop, never one already met or impossible', () => {
    const owner = game(line('music', 'workshop', 'library', 'sleeper', 'tea', 'tea'));
    const seen = new Set<string>();
    for (let seed = 1; seed <= 300; seed += 1) {
      expect(deal(REQUEST_TUNING.fromStop - 1, seed, owner).routes.every((r) => r.request === null)).toBe(true);
      const asked = deal(REQUEST_TUNING.fromStop, seed, owner).routes.flatMap((r) => r.request ?? []);
      expect(asked).toHaveLength(2);
      expect(asked[0]).not.toBe(asked[1]);
      asked.forEach((id) => seen.add(id));
    }
    expect([...seen].sort()).toEqual(['bookends', 'hush', 'snack'].sort());
  });
});

describe('a trip with a request', () => {
  const cars = line('tea', 'music', 'workshop', 'library');
  const start = (request: RequestId | null = 'parade') =>
    act(game(cars, { routes: [{ kind: 'gentle', scenery: 'poppies', encounter: null, request }] }), { type: 'startTrip' }).state;
  const arrange = (s: GameState) => run(s, { type: 'place', source: { id: 1 }, index: 3 });

  test('it pays for the share of the trip it was kept up', () => {
    let s = tick(start(), 45, 0).state;
    expect(requestNow(s)).toMatchObject({ met: false, coins: 0 });
    s = arrange(s);
    expect(requestNow(s)?.met).toBe(true);
    const full = requestPay(s, 'parade', 'gentle');
    expect(full).toBeCloseTo(rateOf(s) * REQUEST.parade.seconds);
    const { state, events } = tick(s, 135, 0);
    const arrived = events.find((e) => e.type === 'arrived');
    expect(arrived?.type === 'arrived' && arrived.request).toMatchObject({ id: 'parade' });
    if (arrived?.type !== 'arrived') throw new Error('no arrival');
    expect(arrived.request?.share).toBeCloseTo(0.75);
    expect(arrived.request?.coins).toBeCloseTo(full * 0.75);
    expect(state.stats.requestsServed).toBe(1);
  });
  test('harder roads pay more for it', () => {
    const s = game(cars);
    expect(requestPay(s, 'nap', 'wild')).toBeCloseTo(requestPay(s, 'nap', 'gentle') * 1.5);
  });
  test('ignoring it costs nothing', () => {
    const plain = tick(start(null), 180, 0);
    const ignored = tick(start(), 180, 0);
    expect(ignored.state.coins).toBeCloseTo(plain.state.coins);
    expect(ignored.state.stats.requestsServed).toBe(0);
    expect(ignored.events.find((e) => e.type === 'arrived')).toMatchObject({ request: { coins: 0 }, home: null });
    expect(plain.events.find((e) => e.type === 'arrived')).toMatchObject({ request: null, home: null });
  });
  test('a last-minute shuffle earns a little but does not count as served', () => {
    const { state } = tick(arrange(tick(start(), 170, 0).state), 10, 0);
    expect(state.stats.requestsServed).toBe(0);
  });
  test('one click puts the train back, and undo reverses that', () => {
    const { state, events } = tick(arrange(start()), 180, 0);
    const arrived = events.find((e) => e.type === 'arrived');
    const home = arrived?.type === 'arrived' ? arrived.home : null;
    expect(home).toEqual([1, 2, 3, 4]);
    const back = run(state, { type: 'putBack', train: home ?? [] });
    expect(back.train.map((c) => c.id)).toEqual([1, 2, 3, 4]);
    expect(run(back, { type: 'undo' }).train.map((c) => c.id)).toEqual(state.train.map((c) => c.id));
  });
  test('putting back keeps cars bought since, and never loses one', () => {
    const s = game(line('tea', 'music', 'workshop', 'library'), { slots: 3, train: line('library', 'tea', 'music'), storage: [{ id: 9, kind: 'guard', level: 1 }] });
    const back = run(s, { type: 'putBack', train: [9, 2, 77] });
    expect(back.train.map((c) => c.id)).toEqual([9, 2, 1]);
    expect(back.storage.map((c) => c.id)).toEqual([3]);
  });
  test('only buying a car does not offer to put anything back', () => {
    const { events } = tick(run(start(), { type: 'buy', kind: 'tea' }), 180, 0);
    expect(events.find((e) => e.type === 'arrived')).toMatchObject({ home: null });
  });
});

test('hints introduce both, once', () => {
  expect(nextHint(game(line('tea')))).toBe('first-specialty');
  const asked = { kind: 'gentle', scenery: 'poppies', encounter: null, request: 'nap' } as const;
  const s = game(line(['tea', 'trolley']), { routes: [asked] });
  expect(nextHint(s)).toBe('first-request');
  expect(nextHint(act(s, { type: 'startTrip' }).state)).toBe('serving');
  expect(nextHint({ ...s, stats: { ...s.stats, requestsServed: 1 } })).toBeNull();
});
