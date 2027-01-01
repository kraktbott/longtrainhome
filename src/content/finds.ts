import type { CarType } from './cars';

export type Rarity = 'common' | 'uncommon' | 'rare' | 'legendary';
export type FindKind = 'trinket' | 'passenger' | 'roof' | 'trim' | 'paint' | 'skin';

export type TrinketId = 'teapot' | 'fern' | 'slippers' | 'whistle' | 'owl';
export type PassengerId = 'conductor' | 'fox' | 'chef' | 'drummer';
export type RoofId = 'lanterns' | 'snowglobe';
export type TrimId = 'boxes' | 'copper';
export type FindId = TrinketId | PassengerId | RoofId | TrimId | 'aurora' | 'moonlight';

interface FindBase {
  readonly name: string;
  readonly rarity: Rarity;
  /** What it does, in one line. */
  readonly effect: string;
  readonly story: string;
}

export type FindSpec = FindBase & (
  | { readonly id: TrinketId; readonly kind: 'trinket'; readonly fits: CarType }
  | { readonly id: PassengerId; readonly kind: 'passenger' }
  | { readonly id: RoofId; readonly kind: 'roof'; readonly charm: number }
  | { readonly id: TrimId; readonly kind: 'trim'; readonly charm: number }
  | { readonly id: 'aurora'; readonly kind: 'paint'; readonly charm: number }
  | { readonly id: 'moonlight'; readonly kind: 'skin'; readonly charm: number }
);

export const FINDS: readonly FindSpec[] = [
  { id: 'teapot', kind: 'trinket', fits: 'food', name: 'Brass Teapot', rarity: 'common', effect: '+10% on a Food car', story: 'Whistles one note, always slightly flat.' },
  { id: 'fern', kind: 'trinket', fits: 'nature', name: 'Pressed Fern', rarity: 'common', effect: '+10% on a Nature car', story: 'Somebody kept it between two timetables.' },
  { id: 'slippers', kind: 'trinket', fits: 'quiet', name: 'Wool Slippers', rarity: 'common', effect: '+10% on a Quiet car', story: 'One size fits most feet, most of the time.' },
  { id: 'whistle', kind: 'trinket', fits: 'lively', name: 'Tin Whistle', rarity: 'common', effect: '+10% on a Lively car', story: 'Comes with three tunes already in it.' },
  { id: 'boxes', kind: 'trim', charm: 2, name: 'Window Boxes', rarity: 'common', effect: '+2 charm on every car that wears them', story: 'Geraniums. They like the breeze.' },
  { id: 'lanterns', kind: 'roof', charm: 2, name: 'Paper Lanterns', rarity: 'common', effect: '+2 charm on every car that wears them', story: 'Lit at dusk, every dusk, by nobody in particular.' },
  { id: 'conductor', kind: 'passenger', name: 'Retired Conductor', rarity: 'uncommon', effect: '+10% cargo payout', story: 'Still checks tickets. Out of fondness.' },
  { id: 'fox', kind: 'passenger', name: 'Sleepy Fox', rarity: 'uncommon', effect: '+1 hour of earnings while you are away', story: 'Keeps an eye on things. One eye.' },
  { id: 'copper', kind: 'trim', charm: 5, name: 'Copper Trim', rarity: 'uncommon', effect: '+5 charm on every car that wears it', story: 'Polished by hand on long straight stretches.' },
  { id: 'snowglobe', kind: 'roof', charm: 5, name: 'Snow Globe Roof', rarity: 'uncommon', effect: '+5 charm on every car that wears it', story: 'It snows when the train takes a corner.' },
  { id: 'chef', kind: 'passenger', name: 'Traveling Chef', rarity: 'rare', effect: 'Food cars also get neighbor bonuses from cars two slots away', story: 'Runs the length of the train with a hot pan.' },
  { id: 'owl', kind: 'trinket', fits: 'neutral', name: 'Clockwork Owl', rarity: 'rare', effect: 'A Guard Car fully protects four slots each way, not two', story: 'Never blinks. Has to be wound on Tuesdays.' },
  { id: 'aurora', kind: 'paint', charm: 15, name: 'Aurora Paint', rarity: 'rare', effect: '+15 charm on every car that wears it', story: 'The tin is heavier at night.' },
  { id: 'drummer', kind: 'passenger', name: 'The Quiet Drummer', rarity: 'legendary', effect: 'Lively and Quiet cars no longer bother each other', story: 'You feel the rhythm more than hear it.' },
  { id: 'moonlight', kind: 'skin', charm: 40, name: 'Moonlight Engine', rarity: 'legendary', effect: '+40 charm and a glowing trail', story: 'It was always under the paint.' },
];

export const FIND: Readonly<Record<FindId, FindSpec>> = Object.fromEntries(FINDS.map((f) => [f.id, f])) as Record<FindId, FindSpec>;

export const RARITY_NAME: Readonly<Record<Rarity, string>> = {
  common: 'Common', uncommon: 'Uncommon', rare: 'Rare', legendary: 'Legendary',
};

/** See GAME_DESIGN.md section 7. */
export const FIND_TUNING = {
  odds: { uncommon: 0.22, rare: 0.07, legendary: 0.01 },
  /** After this many trips without a legendary, the next one is certain. */
  droughtLimit: 59,
  /** Charm at which the odds boost is halfway to its limit of 2. */
  charmHalf: 100,
  trinketRankBonus: 0.1,
  maxRank: 5,
  duplicateDust: { common: 1, uncommon: 3, rare: 10, legendary: 40 },
  dustPrice: { common: 10, uncommon: 30, rare: 100, legendary: 400 },
  conductorCargo: 0.1,
  foxSeconds: 3600,
  carsPerSeat: 5,
  repaintShare: 0.25,
  paintCharm: 1,
  /** For every different paint on the train after the first. */
  paletteCharm: 5,
  /** Within a rarity, anything that would not just turn to stardust is this much likelier. */
  freshWeight: 3,
  /** The very first find, which leads into decorating. */
  first: 'boxes',
} as const;
