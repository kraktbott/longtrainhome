import { describe, expect, test } from 'vitest';
import type { CarKind } from '../../src/content/cars';
import {
  copyPrice, levelCost, nextMilestone, pairLink, quoteUpgrade, slotCost, soloEarnings, trainReport, type Earner,
} from '../../src/core/economy';

const cars = (...kinds: (CarKind | [CarKind, number])[]): Earner[] =>
  kinds.map((k) => (Array.isArray(k) ? { kind: k[0], level: k[1] } : { kind: k, level: 1 }));

describe('prices', () => {
  test('copies cost four times more each', () => {
    expect([0, 1, 2].map((n) => copyPrice('tea', n))).toEqual([30, 120, 480]);
  });
  test('level cost uses the listed price and the current level', () => {
    expect(levelCost('tea', 1)).toBeCloseTo(17.25);
    expect(levelCost('sleeper', 10)).toBeCloseTo(75 * 1.15 ** 10);
    expect(levelCost('guard', 2)).toBeCloseTo(2500 * 1.35 ** 2);
  });
  test('slots start at 50 and grow', () => {
    expect(slotCost(3)).toBe(50);
    expect(slotCost(5)).toBeCloseTo(242);
  });
  test('quotes: exact counts, max, and the level cap', () => {
    const tea = { kind: 'tea', level: 1 } as const;
    const two = levelCost('tea', 1) + levelCost('tea', 2);
    expect(quoteUpgrade(tea, 1, 0)).toEqual({ levels: 1, cost: levelCost('tea', 1) });
    expect(quoteUpgrade(tea, 'max', two).levels).toBe(2);
    expect(quoteUpgrade(tea, 'max', two - 0.01).levels).toBe(1);
    expect(quoteUpgrade(tea, 'max', 0)).toEqual({ levels: 0, cost: 0 });
    expect(quoteUpgrade({ kind: 'tea', level: 1000 }, 10, 1e300).levels).toBe(0);
  });
});

describe('one car', () => {
  test('earnings double at 25, 50, 75', () => {
    expect(soloEarnings({ kind: 'tea', level: 24 })).toBe(24);
    expect(soloEarnings({ kind: 'tea', level: 25 })).toBe(50);
    expect(soloEarnings({ kind: 'tea', level: 50 })).toBe(200);
    expect(nextMilestone(24)).toBe(25);
    expect(nextMilestone(25)).toBe(50);
  });
});

describe('neighbors', () => {
  test.each([
    ['tea', 'greenhouse', 0.25], ['bakery', 'music', 0.25], ['sleeper', 'library', 0.25], ['music', 'sleeper', -0.25],
    ['tea', 'sleeper', 0], ['tea', 'bakery', 0], ['tea', 'tea', 0], ['library', 'library', 0],
    ['guard', 'tea', 0], ['greenhouse', 'music', 0], ['music', 'workshop', 0], ['greenhouse', 'sleeper', 0],
  ] as const)('%s + %s = %d, in either order', (a, b, effect) => {
    expect(pairLink(a, b, true).effect).toBe(effect);
    expect(pairLink(b, a, true).effect).toBe(effect);
  });
  test('both cars gain, and left and right add together', () => {
    const r = trainReport(cars('tea', 'greenhouse', 'bakery'));
    expect(r.cars.map((c) => c.neighborBonus)).toEqual([0.25, 0.5, 0.25]);
    expect(r.variety).toBeCloseTo(1.16);
    expect(r.total).toBeCloseTo((1.25 + 15 * 1.5 + 60 * 1.25) * 1.16);
    expect(r.totalWithoutNeighbors).toBeCloseTo(76 * 1.16);
  });
  test('two penalties halve a car', () => {
    expect(trainReport(cars('sleeper', 'music', 'library')).cars[1]?.neighborBonus).toBe(-0.5);
  });
});

describe('variety', () => {
  test('counts types, not copies, and ignores guards', () => {
    expect(trainReport(cars('tea', 'tea', 'guard')).variety).toBe(1);
    expect(trainReport(cars('tea', 'sleeper', 'guard')).variety).toBeCloseTo(1.08);
  });
  test('empty, single, and guard-only trains', () => {
    expect(trainReport([])).toMatchObject({ total: 0, variety: 1, links: [] });
    expect(trainReport(cars('tea')).total).toBe(1);
    expect(trainReport(cars('guard')).total).toBe(0);
  });
});

describe('secret pairs', () => {
  test('replace the normal rule', () => {
    const r = trainReport(cars('music', 'observatory'));
    expect(r.links[0]).toMatchObject({ kind: 'secret', effect: 0.5 });
  });
  test('a shared car joins the pair that earns more', () => {
    const r = trainReport(cars(['library', 1], 'tea', ['library', 5]));
    expect(r.links.map((l) => l.kind)).toEqual(['none', 'secret']);
    expect(trainReport(cars(['library', 5], 'tea', ['library', 1])).links.map((l) => l.kind)).toEqual(['secret', 'none']);
  });
  test('a busy Music Car and Observatory do not annoy each other', () => {
    const r = trainReport(cars(['observatory', 9], 'music', 'observatory'));
    expect(r.links.map((l) => l.effect)).toEqual([0.5, 0]);
  });
  test('chains pick the best combination, checked against every possibility', () => {
    const chain = cars(['observatory', 3], ['music', 90], ['observatory', 8], ['music', 2], ['observatory', 1], ['music', 40]);
    const solo = chain.map(soloEarnings);
    let best = 0;
    for (let mask = 0; mask < 32; mask += 1) {
      if (mask & (mask << 1)) continue;
      let extra = 0;
      for (let i = 0; i < 5; i += 1) if (mask & (1 << i)) extra += 0.5 * ((solo[i] ?? 0) + (solo[i + 1] ?? 0));
      best = Math.max(best, extra);
    }
    const r = trainReport(chain);
    expect(r.total / r.variety).toBeCloseTo(solo.reduce((a, b) => a + b, 0) + best, 3);
  });
});

test('a full train at maximum level stays a safe number', () => {
  const r = trainReport(cars(...new Array<[CarKind, number]>(20).fill(['observatory', 1000])));
  expect(Number.isFinite(r.total)).toBe(true);
  expect(r.total).toBeLessThan(Number.MAX_VALUE / 1e100);
});
