/** Every balance number that is not part of a car lives here. See GAME_DESIGN.md section 4. */
export const TUNING = {
  startCoins: 30,
  startSlots: 3,
  maxSlots: 20,

  levelCostFactor: 0.5,
  levelCostGrowth: 1.15,
  guardLevelCostGrowth: 1.35,
  /** Earnings double each time a car's level reaches a multiple of this. */
  levelsPerDoubling: 25,
  maxLevel: 1000,

  copyPriceGrowth: 4,
  slotCostBase: 50,
  slotCostGrowth: 2.2,
  varietyPerType: 0.08,

  awayRate: 0.5,
  awayCapSeconds: 8 * 3600,
  /** Shorter absences pay out quietly, with no welcome-back panel. */
  awayPanelSeconds: 60,

  tripSeconds: 180,
  /** The first trips are short, so neighbors start to matter early. */
  firstTripsSeconds: [60, 120] as readonly number[],
  /** The first trip is offered after this long, or as soon as two cars are owned. */
  firstTripSeconds: 120,

  regionGoalStops: 30,
  regionGoalCoins: 100_000_000,

  /** Only for the distance shown in records. */
  metersPerSecond: 22,

  undoLimit: 20,
} as const;
