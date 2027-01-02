import type { CarKind, CarType } from './cars';

/** From this level, a car can take one of two specialties. */
export const SPECIALTY_LEVEL = 25;

/** What a specialty does. All amounts are added to a car's bonus, such as 0.3 for +30%. */
export interface SpecialtyEffect {
  /** For the car itself, always. */
  readonly own?: number;
  /** For the car itself, as the first car of the train. */
  readonly first?: number;
  /** For the car itself, as the last car of the train. */
  readonly last?: number;
  /** For the car itself, per other kind of car of its type in the same unbroken row. */
  readonly row?: number;
  /** For the car itself, per other car of this type within `reach` slots. */
  readonly near?: { readonly type: CarType; readonly reach: number; readonly each: number };
  /** For the car itself, with no other car of this type within `reach` slots. */
  readonly without?: { readonly type: CarType; readonly reach: number; readonly bonus: number };
  /** For the car itself, per car of this type anywhere on the train, up to `most` cars. */
  readonly aboard?: { readonly type: CarType; readonly each: number; readonly most: number };
  /** For the car itself, per other kind of earning car on the train. */
  readonly kinds?: number;
  /** For other cars within `reach` slots, except its own kind. */
  readonly gift?: { readonly reach: number; readonly each: number; readonly type?: CarType };
  /** Lively and Quiet neighbors stop bothering this car, and it stops bothering them. */
  readonly calm?: true;
}

export interface Specialty extends SpecialtyEffect {
  readonly id: string;
  readonly name: string;
  readonly text: string;
}

/** Two per earning car. Every one depends on the rest of the train, so the right answer changes with the layout. */
export const SPECIALTIES: Readonly<Partial<Record<CarKind, readonly [Specialty, Specialty]>>> = {
  tea: [
    { id: 'cocoa', name: 'Bedtime Cocoa', text: 'Gives Quiet cars up to two slots away 20%.', gift: { reach: 2, each: 0.2, type: 'quiet' } },
    { id: 'trolley', name: 'Tea Trolley', text: 'Gives both neighbors 15%.', gift: { reach: 1, each: 0.15 } },
  ],
  sleeper: [
    { id: 'bunkhouse', name: 'Bunkhouse', text: 'Earns 30% more for each other kind of Quiet car in the same row.', row: 0.3 },
    { id: 'soundproof', name: 'Soundproof Walls', text: 'Earns 20% more, and no noise complaints with its neighbors.', own: 0.2, calm: true },
  ],
  greenhouse: [
    { id: 'porch', name: 'Front Garden', text: 'Earns 120% more as the first car of the train.', first: 1.2 },
    { id: 'crates', name: 'Fresh Crates', text: 'Gives Food cars up to two slots away 15%.', gift: { reach: 2, each: 0.15, type: 'food' } },
  ],
  bakery: [
    { id: 'breakfast', name: 'Breakfast in Bed', text: 'Earns 30% more for each Quiet car up to two slots away.', near: { type: 'quiet', reach: 2, each: 0.3 } },
    { id: 'market', name: 'Farm to Table', text: 'Earns 6% more for each Nature car on the train, up to five.', aboard: { type: 'nature', each: 0.06, most: 5 } },
  ],
  library: [
    { id: 'reading', name: 'Reading Room', text: 'Earns 20% more for each other kind of Quiet car in the same row.', row: 0.2 },
    { id: 'archive', name: 'Town Archive', text: 'Earns 3% more for each other kind of car on the train.', kinds: 0.03 },
  ],
  music: [
    { id: 'headliner', name: 'Headliner', text: 'Earns 35% more with no other Lively car within two slots.', without: { type: 'lively', reach: 2, bonus: 0.35 } },
    { id: 'dinner', name: 'Dinner Jazz', text: 'Gives cars up to two slots away 8%, and no noise complaints with its neighbors.', gift: { reach: 2, each: 0.08 }, calm: true },
  ],
  workshop: [
    { id: 'assembly', name: 'Assembly Line', text: 'Earns 9% more for each other Lively car on the train, up to four.', aboard: { type: 'lively', each: 0.09, most: 4 } },
    { id: 'tuneups', name: 'Tune-ups', text: 'Gives both neighbors 20%.', gift: { reach: 1, each: 0.2 } },
  ],
  aquarium: [
    { id: 'deep', name: 'Deep Tank', text: 'Earns 30% more with no Lively car within two slots.', without: { type: 'lively', reach: 2, bonus: 0.3 } },
    { id: 'lagoon', name: 'Lagoon', text: 'Earns 20% more for each Quiet car up to two slots away.', near: { type: 'quiet', reach: 2, each: 0.2 } },
  ],
  observatory: [
    { id: 'clear', name: 'Clear Skies', text: 'Earns 70% more as the last car of the train.', last: 0.7 },
    { id: 'party', name: 'Star Party', text: 'Earns 13% more for each Lively car up to two slots away.', near: { type: 'lively', reach: 2, each: 0.13 } },
  ],
};

export const specialtyOf = (kind: CarKind, id: string | undefined): Specialty | null =>
  (id === undefined ? undefined : SPECIALTIES[kind]?.find((s) => s.id === id)) ?? null;
