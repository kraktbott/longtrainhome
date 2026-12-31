export type CarType = 'food' | 'quiet' | 'nature' | 'lively' | 'neutral';

export type CarKind =
  | 'tea'
  | 'sleeper'
  | 'greenhouse'
  | 'bakery'
  | 'guard'
  | 'library'
  | 'music'
  | 'workshop'
  | 'aquarium'
  | 'observatory';

export interface CarSpec {
  readonly kind: CarKind;
  readonly name: string;
  readonly type: CarType;
  /** Stops completed before this car can be bought. */
  readonly unlockStop: number;
  readonly price: number;
  /** Coins per second at level 1 with no bonuses. */
  readonly base: number;
  readonly blurb: string;
}

/** In unlock order. */
export const CARS: readonly CarSpec[] = [
  { kind: 'tea', name: 'Tea Car', type: 'food', unlockStop: 0, price: 30, base: 1, blurb: 'The kettle is always on.' },
  { kind: 'sleeper', name: 'Sleeper', type: 'quiet', unlockStop: 0, price: 150, base: 4, blurb: 'Six bunks and one shared snore.' },
  { kind: 'greenhouse', name: 'Greenhouse', type: 'nature', unlockStop: 1, price: 800, base: 15, blurb: 'Tomatoes with a window seat.' },
  { kind: 'bakery', name: 'Bakery', type: 'food', unlockStop: 2, price: 4_000, base: 60, blurb: 'You can smell it three cars away.' },
  { kind: 'guard', name: 'Guard Car', type: 'neutral', unlockStop: 3, price: 5_000, base: 0, blurb: 'A lantern, a whistle, and a very good dog.' },
  { kind: 'library', name: 'Library', type: 'quiet', unlockStop: 4, price: 20_000, base: 220, blurb: 'Late fees are paid in biscuits.' },
  { kind: 'music', name: 'Music Car', type: 'lively', unlockStop: 7, price: 100_000, base: 850, blurb: 'The piano is bolted down. Mostly.' },
  { kind: 'workshop', name: 'Workshop', type: 'lively', unlockStop: 11, price: 500_000, base: 3_200, blurb: 'Fixes anything, loudly.' },
  { kind: 'aquarium', name: 'Aquarium', type: 'nature', unlockStop: 16, price: 2_500_000, base: 12_000, blurb: 'The fish think they are the ones moving.' },
  { kind: 'observatory', name: 'Observatory', type: 'quiet', unlockStop: 22, price: 12_000_000, base: 45_000, blurb: 'Best seats in the galaxy.' },
];

export const CAR: Readonly<Record<CarKind, CarSpec>> = Object.fromEntries(
  CARS.map((c) => [c.kind, c]),
) as Record<CarKind, CarSpec>;

export const TYPE_NAME: Readonly<Record<CarType, string>> = {
  food: 'Food',
  quiet: 'Quiet',
  nature: 'Nature',
  lively: 'Lively',
  neutral: 'Neutral',
};

/** A rule applies to both cars of a touching pair. Pairs not listed have no effect. */
export interface PairRule {
  readonly types: readonly [CarType, CarType];
  readonly effect: number;
  readonly flavor: string;
}

export const PAIR_RULES: readonly PairRule[] = [
  { types: ['food', 'nature'], effect: 0.25, flavor: 'Fresh ingredients' },
  { types: ['food', 'lively'], effect: 0.25, flavor: 'Dinner and a show' },
  { types: ['quiet', 'quiet'], effect: 0.25, flavor: 'A peaceful stretch' },
  { types: ['lively', 'quiet'], effect: -0.25, flavor: 'Noise complaints' },
];

export type SecretId = 'nook' | 'fishes' | 'starlight';

export interface SecretPair {
  readonly id: SecretId;
  readonly name: string;
  readonly cars: readonly [CarKind, CarKind];
  readonly hint: string;
  readonly story: string;
}

export const SECRET_EFFECT = 0.5;

export const SECRET_PAIRS: readonly SecretPair[] = [
  {
    id: 'nook',
    name: 'Reading Nook',
    cars: ['tea', 'library'],
    hint: 'A good chapter deserves a warm cup.',
    story: 'Somebody carried a teapot next door and nobody has turned a page quickly since.',
  },
  {
    id: 'fishes',
    name: 'Sleeping with the Fishes',
    cars: ['sleeper', 'aquarium'],
    hint: 'Nothing sends you off like slow blue light.',
    story: 'The bunks glow blue now. Everyone dreams of swimming.',
  },
  {
    id: 'starlight',
    name: 'Starlight Concert',
    cars: ['music', 'observatory'],
    hint: 'Some songs are too big for a ceiling.',
    story: 'They opened the dome for the second verse, and the sky leaned in.',
  },
];
