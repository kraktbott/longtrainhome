export type RouteKind = 'gentle' | 'scenic' | 'wild';
export type EncounterKind = 'bandits' | 'storm' | 'moths';
export type SceneryId = 'poppies' | 'birches' | 'windmills' | 'orchard';

export interface RouteSpec {
  readonly kind: RouteKind;
  readonly name: string;
  /** 0 means nothing ever happens on the way. */
  readonly danger: number;
  readonly cargoSeconds: number;
  /** Multiplies the odds of rare and legendary finds. */
  readonly luck: number;
}

export const ROUTES: readonly RouteSpec[] = [
  { kind: 'gentle', name: 'Gentle', danger: 0, cargoSeconds: 60, luck: 1 },
  { kind: 'scenic', name: 'Scenic', danger: 1, cargoSeconds: 60, luck: 1.5 },
  { kind: 'wild', name: 'Wild', danger: 1.6, cargoSeconds: 90, luck: 2 },
];

export const ROUTE: Readonly<Record<RouteKind, RouteSpec>> = Object.fromEntries(ROUTES.map((r) => [r.kind, r])) as Record<RouteKind, RouteSpec>;

export const SCENERY: readonly { readonly id: SceneryId; readonly name: string; readonly line: string }[] = [
  { id: 'poppies', name: 'Poppy Fields', line: 'Red and gold, right up to the rails.' },
  { id: 'birches', name: 'Silver Birches', line: 'Pale trunks and quiet light.' },
  { id: 'windmills', name: 'Windmill Hills', line: 'Slow sails turning on every slope.' },
  { id: 'orchard', name: 'Orchard Mile', line: 'Row after row of ripe fruit.' },
];

export interface EncounterSpec {
  readonly kind: EncounterKind;
  readonly name: string;
  /** What they do, for a sentence that starts with their name. */
  readonly plan: string;
  readonly who: 'They' | 'It';
  /** Who they go for. */
  readonly targets: string;
  readonly reward: string;
  readonly won: string;
  readonly lost: string;
}

export const ENCOUNTERS: readonly EncounterSpec[] = [
  {
    kind: 'bandits', name: 'Sky Bandits', plan: 'go for', who: 'They', targets: 'the first and last cars', reward: '+50% cargo',
    won: 'The bandits left politely, and paid for their tea.', lost: 'The bandits helped themselves to some cargo.',
  },
  {
    kind: 'storm', name: 'Storm Spirit', plan: 'looks for', who: 'It', targets: 'the longest stretch without a guard', reward: 'an uncommon find or better',
    won: 'The storm sighed, and dropped something shiny.', lost: 'The storm sulked and rained on some cargo.',
  },
  {
    kind: 'moths', name: 'Lantern Moths', plan: 'gather at', who: 'They', targets: 'your most charming car', reward: 'a bonus decoration',
    won: 'The moths admired the view and left a gift.', lost: 'The moths nibbled some of the cargo.',
  },
];

export const ENCOUNTER: Readonly<Record<EncounterKind, EncounterSpec>> = Object.fromEntries(ENCOUNTERS.map((e) => [e.kind, e])) as Record<EncounterKind, EncounterSpec>;

/** See GAME_DESIGN.md section 6. */
export const ENCOUNTER_TUNING = {
  dangerBase: 8,
  dangerGrowth: 1.21,
  guardBase: 10,
  guardGrowth: 1.2,
  guardReach: 2,
  owlReach: 4,
  farShare: 0.5,
  maxLoss: 0.5,
  /** How far into the trip it happens. */
  at: 0.5,
  /** Visitors linger this long before it is decided, so there is time to rearrange. */
  settleSeconds: 12,
  banditBonus: 0.5,
  /** Below this share of the danger, the card says "Likely loss" instead of "Risky". */
  riskyShare: 0.5,
  /** Stops completed before Scenic and Wild cards appear. */
  opensAt: 3,
} as const;
