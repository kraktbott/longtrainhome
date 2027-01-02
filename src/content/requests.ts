import type { CarKind, CarType } from './cars';

export type RequestId = 'picnic' | 'snack' | 'garden' | 'parade' | 'bookends' | 'sampler' | 'nap' | 'hush' | 'mixed';

/** What a request is checked against: the train, front to back. */
export type Lineup = readonly { readonly kind: CarKind; readonly type: CarType }[];

export interface RequestSpec {
  readonly id: RequestId;
  readonly name: string;
  /** Who is asking, and why. */
  readonly story: string;
  /** Finishes "They would like…". */
  readonly wish: string;
  /** The same, for a tight space. */
  readonly short: string;
  /** Seconds of earnings it pays when kept up for a whole Gentle trip. */
  readonly seconds: number;
  readonly met: (train: Lineup) => boolean;
  /** How close this train is, in a few words. Only asked while it isn't met. */
  readonly status: (train: Lineup) => string;
  /** Whether these cars could ever do it, in some order, with the rest left in storage. */
  readonly possible: (owned: Lineup, slots: number) => boolean;
}

const count = (cars: Lineup, type: CarType) => cars.filter((c) => c.type === type).length;
const longest = (cars: Lineup, type: CarType) => cars.reduce(({ best, run }, c) => {
  const next = c.type === type ? run + 1 : 0;
  return { best: Math.max(best, next), run: next };
}, { best: 0, run: 0 }).best;
const noisy = (a?: { type: CarType }, b?: { type: CarType }) => (a?.type === 'quiet' && b?.type === 'lively') || (a?.type === 'lively' && b?.type === 'quiet');
const clashes = (cars: Lineup, clash: (a: Lineup[number], b: Lineup[number]) => boolean) => cars.filter((c, i) => { const next = cars[i + 1]; return next && clash(c, next); }).length;
const TYPES: readonly CarType[] = ['food', 'quiet', 'nature', 'lively'];

export const REQUESTS: readonly RequestSpec[] = [
  {
    id: 'snack', name: 'Midnight Snack', story: 'Someone at the next stop can never sleep without a bite first.',
    wish: 'a Food car between two Quiet cars', short: 'Food between two Quiet', seconds: 40,
    status: (t) => (count(t, 'food') && count(t, 'quiet') >= 2 ? 'not yet' : 'cars missing'),
    met: (t) => t.some((c, i) => c.type === 'food' && t[i - 1]?.type === 'quiet' && t[i + 1]?.type === 'quiet'),
    possible: (o) => count(o, 'food') >= 1 && count(o, 'quiet') >= 2,
  },
  {
    id: 'picnic', name: 'Village Picnic', story: 'The whole village is out on the platform with blankets.',
    wish: 'three Food cars in a row', short: 'Three Food in a row', seconds: 50,
    status: (t) => `${longest(t, 'food')} of 3`,
    met: (t) => longest(t, 'food') >= 3, possible: (o, slots) => slots >= 3 && count(o, 'food') >= 3,
  },
  {
    id: 'garden', name: 'Garden Tour', story: 'The gardening club wants to see green coming and going.',
    wish: 'a Nature car at the front and another at the back', short: 'Nature at both ends', seconds: 50,
    status: (t) => `${Number(t[0]?.type === 'nature') + Number(t.length > 1 && t.at(-1)?.type === 'nature')} of 2`,
    met: (t) => t.length >= 2 && t[0]?.type === 'nature' && t.at(-1)?.type === 'nature',
    possible: (o) => count(o, 'nature') >= 2,
  },
  {
    id: 'parade', name: 'Station Parade', story: 'There is a brass band waiting, and it would like company.',
    wish: 'two Lively cars at the front', short: 'Two Lively at the front', seconds: 45,
    status: (t) => `${Number(t[0]?.type === 'lively') + Number(t[1]?.type === 'lively')} of 2`,
    met: (t) => t[0]?.type === 'lively' && t[1]?.type === 'lively', possible: (o) => count(o, 'lively') >= 2,
  },
  {
    id: 'bookends', name: 'Matching Pair', story: 'The station master likes things tidy.',
    wish: 'the same kind of car at the front and at the back', short: 'Same car at both ends', seconds: 45,
    status: () => 'not yet',
    met: (t) => t.length >= 2 && t[0]?.kind === t.at(-1)?.kind,
    possible: (o) => new Set(o.map((c) => c.kind)).size < o.length,
  },
  {
    id: 'sampler', name: 'A Bit of Everything', story: 'The school is visiting, and nobody could agree.',
    wish: 'Food, Quiet, Nature, and Lively as the first four cars, in any order', short: 'All four types up front', seconds: 50,
    status: (t) => `${TYPES.filter((type) => t.slice(0, 4).some((c) => c.type === type)).length} of 4`,
    met: (t) => TYPES.every((type) => t.slice(0, 4).some((c) => c.type === type)),
    possible: (o, slots) => slots >= 4 && TYPES.every((type) => count(o, type) >= 1),
  },
  {
    id: 'nap', name: 'Long Nap', story: 'The night shift is going home and would like some peace.',
    wish: 'four Quiet cars in a row', short: 'Four Quiet in a row', seconds: 60,
    status: (t) => `${longest(t, 'quiet')} of 4`,
    met: (t) => longest(t, 'quiet') >= 4, possible: (o, slots) => slots >= 4 && count(o, 'quiet') >= 4,
  },
  {
    id: 'hush', name: 'Hush Now', story: 'There is a new baby at the next stop.',
    wish: 'at least two Quiet and two Lively cars, with none of them touching the other type', short: 'Quiet and Lively apart', seconds: 60,
    status: (t) => { const n = clashes(t, noisy); return n ? `${n} touching` : 'two of each'; },
    met: (t) => count(t, 'quiet') >= 2 && count(t, 'lively') >= 2 && !t.some((c, i) => noisy(c, t[i + 1])),
    possible: (o, slots) => slots >= 5 && count(o, 'quiet') >= 2 && count(o, 'lively') >= 2,
  },
  {
    id: 'mixed', name: 'Mixed Company', story: 'The mayor says everyone should meet someone new.',
    wish: 'at least eight cars, with no two of the same type touching', short: 'No type touching its own', seconds: 75,
    status: (t) => { const n = clashes(t, (a, b) => a.type === b.type); return n ? `${n} touching` : `${t.length} of 8 cars`; },
    met: (t) => t.length >= 8 && !t.some((c, i) => c.type === t[i + 1]?.type),
    possible: (o, slots) => slots >= 8 && [...TYPES, 'neutral' as const].reduce((sum, type) => sum + Math.min(4, count(o, type)), 0) >= 8,
  },
];

export const REQUEST: Readonly<Record<RequestId, RequestSpec>> = Object.fromEntries(REQUESTS.map((r) => [r.id, r])) as Record<RequestId, RequestSpec>;

export const REQUEST_TUNING = {
  /** Stops completed before requests appear. */
  fromStop: 5,
  /** How many of the three cards carry one, each different. */
  cards: 2,
  /** Harder roads pay more for the same request. */
  routePay: { gentle: 1, scenic: 1.25, wild: 1.5 },
  /** Kept up for this share of the trip, it counts as served. */
  servedShare: 0.5,
} as const;
