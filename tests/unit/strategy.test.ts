import { describe, expect, test } from 'vitest';
import type { CarKind } from '../../src/content/cars';
import { REQUEST, REQUEST_TUNING, REQUESTS, type RequestId } from '../../src/content/requests';
import { SPECIALTIES, SPECIALTY_LEVEL } from '../../src/content/specialties';
import { trainReport, type Earner } from '../../src/core/economy';
import { nextHint } from '../../src/core/advice';
import { act, canSpecialize, deal, newGame, previewSpecialty, rateOf, requestMet, requestNow, requestPay, tick, type Action, type Car, type GameState } from '../../src/core/game';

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
      const real = [s.own, s.last, s.row, s.near?.each, s.aboard?.each, s.kinds, s.gift?.each].filter((n) => n !== undefined).map((n) => Math.round(n * 100));
      expect(said, s.name).toEqual(real);
    }
  });
  test('steady ones work anywhere', () => {
    expect(own(0, ['greenhouse', 'hothouse'])).toBeCloseTo(0.35);
    expect(trainReport(line(['greenhouse', 'hothouse'])).total).toBeCloseTo(trainReport(line('greenhouse')).total * 1.35);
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
    expect(own(0, ['bakery', 'market'], ...new Array<CarKind>(7).fill('aquarium'))).toBeCloseTo(0.5);
    expect(own(0, ['library', 'archive'], 'library', 'tea', 'sleeper', 'guard')).toBeCloseTo(0.08);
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
  test('one that does not belong to the car does nothing', () => expect(own(0, ['tea', 'hothouse'])).toBe(0));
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
  test('one card in three from the fifth stop, never one already met or impossible', () => {
    const owner = game(line('music', 'workshop', 'library', 'sleeper', 'tea'));
    const seen = new Set<string>();
    for (let seed = 1; seed <= 300; seed += 1) {
      expect(deal(REQUEST_TUNING.fromStop - 1, seed, owner).routes.every((r) => r.request === null)).toBe(true);
      const asked = deal(REQUEST_TUNING.fromStop, seed, owner).routes.flatMap((r) => r.request ?? []);
      expect(asked).toHaveLength(1);
      asked.forEach((id) => seen.add(id));
    }
    expect([...seen].sort()).toEqual(['hush', 'snack'].sort());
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
    const full = requestPay(s, 'parade');
    expect(full).toBeCloseTo(rateOf(s) * REQUEST.parade.seconds);
    const { state, events } = tick(s, 135, 0);
    const arrived = events.find((e) => e.type === 'arrived');
    expect(arrived?.type === 'arrived' && arrived.request).toMatchObject({ id: 'parade' });
    if (arrived?.type !== 'arrived') throw new Error('no arrival');
    expect(arrived.request?.share).toBeCloseTo(0.75);
    expect(arrived.request?.coins).toBeCloseTo(full * 0.75);
    expect(state.stats.requestsServed).toBe(1);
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
