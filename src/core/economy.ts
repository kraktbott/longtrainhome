import {
  CAR, CARS, PAIR_RULES, SECRET_EFFECT, SECRET_PAIRS,
  type CarKind, type CarType, type SecretPair,
} from '../content/cars';
import type { TrinketId } from '../content/finds';
import { SPECIALTIES, specialtyOf, type Specialty } from '../content/specialties';
import { TUNING } from '../content/tuning';

/** The parts of a car that decide what it earns. */
export interface Earner {
  readonly kind: CarKind;
  readonly level: number;
  readonly trinket?: TrinketId;
  readonly specialty?: string;
}

/** What finds do to earnings. Built by `perksFor`. */
export interface Perks {
  /** Food cars also get neighbor bonuses from cars two slots away. */
  readonly chef: boolean;
  /** Lively and Quiet cars don't bother each other. */
  readonly drummer: boolean;
  /** Bonus for the car carrying each trinket, such as 0.2. */
  readonly trinkets: Readonly<Partial<Record<TrinketId, number>>>;
}

export const NO_PERKS: Perks = { chef: false, drummer: false, trinkets: {} };

// ---------- Prices ----------

export function copyPrice(kind: CarKind, owned: number): number {
  return CAR[kind].price * TUNING.copyPriceGrowth ** owned;
}

export function levelCost(kind: CarKind, currentLevel: number): number {
  const growth = kind === 'guard' ? TUNING.guardLevelCostGrowth : TUNING.levelCostGrowth;
  return TUNING.levelCostFactor * CAR[kind].price * growth ** currentLevel;
}

export function slotCost(slotsOwned: number): number {
  return TUNING.slotCostBase * TUNING.slotCostGrowth ** (slotsOwned - TUNING.startSlots);
}

export interface UpgradeQuote {
  readonly levels: number;
  readonly cost: number;
}

/** Price of exactly `count` levels, or of as many as `coins` can buy for 'max' (possibly 0). */
export function quoteUpgrade(car: Earner, count: number | 'max', coins: number): UpgradeQuote {
  const limit = Math.min(count === 'max' ? Infinity : count, TUNING.maxLevel - car.level);
  let levels = 0;
  let cost = 0;
  while (levels < limit) {
    const next = levelCost(car.kind, car.level + levels);
    if (count === 'max' && cost + next > coins) break;
    cost += next;
    levels += 1;
  }
  return { levels, cost };
}

// ---------- One car ----------

/** Earnings before neighbors and variety. */
export function soloEarnings(car: Earner): number {
  return CAR[car.kind].base * car.level * 2 ** Math.floor(car.level / TUNING.levelsPerDoubling);
}

export function nextMilestone(level: number): number {
  return (Math.floor(level / TUNING.levelsPerDoubling) + 1) * TUNING.levelsPerDoubling;
}

// ---------- Pairs ----------

export type LinkKind = 'bonus' | 'penalty' | 'secret' | 'none';

export interface Link {
  readonly kind: LinkKind;
  /** Added to the bonus of both cars, such as 0.25. */
  readonly effect: number;
  readonly flavor: string;
  readonly secret: SecretPair | null;
}

const NO_LINK: Link = { kind: 'none', effect: 0, flavor: '', secret: null };

function findLink(a: CarKind, b: CarKind, secretActive: boolean): Link {
  if (a === b) return NO_LINK;
  const matches = <T>(pair: readonly [T, T], x: T, y: T) => (pair[0] === x && pair[1] === y) || (pair[0] === y && pair[1] === x);
  const secret = SECRET_PAIRS.find((p) => matches(p.cars, a, b));
  if (secret) {
    return secretActive
      ? { kind: 'secret', effect: SECRET_EFFECT, flavor: secret.name, secret }
      : { ...NO_LINK, flavor: 'One of these cars is busy with another secret pair', secret };
  }
  const rule = PAIR_RULES.find((r) => matches(r.types, CAR[a].type, CAR[b].type));
  if (!rule) return NO_LINK;
  return { kind: rule.effect > 0 ? 'bonus' : 'penalty', effect: rule.effect, flavor: rule.flavor, secret: null };
}

/** Every pair worked out once, because previews and the simulator ask thousands of times. */
const table = (secretActive: boolean) => new Map(CARS.map((a) => [
  a.kind, new Map(CARS.map((b) => [b.kind, findLink(a.kind, b.kind, secretActive)])),
]));
const ACTIVE = table(true);
const IDLE = table(false);

/** What two touching cars do to each other. `secretActive` is false when a secret pair is busy elsewhere. */
export function pairLink(a: CarKind, b: CarKind, secretActive: boolean): Link {
  return (secretActive ? ACTIVE : IDLE).get(a)?.get(b) ?? NO_LINK;
}

/**
 * Decides which touching secret pairs are active: each car may join only one, and the choice
 * that earns the most wins. Links form a chain, so checking "use this link or skip it" from
 * front to back finds the best choice exactly. An unused secret pair is always worth 0.
 */
function activeSecrets(cars: readonly Earner[], solo: readonly number[]): boolean[] {
  const links = Math.max(0, cars.length - 1);
  const active = new Array<boolean>(links).fill(false);
  // best[i] = most extra earnings using only links before i
  const best = new Array<number>(links + 1).fill(0);
  const take = new Array<boolean>(links).fill(false);
  for (let i = 0; i < links; i += 1) {
    const a = cars[i] as Earner;
    const b = cars[i + 1] as Earner;
    const skip = best[i] as number;
    let use = -1;
    if (pairLink(a.kind, b.kind, true).secret) {
      use = (i > 0 ? (best[i - 1] as number) : 0) + SECRET_EFFECT * ((solo[i] as number) + (solo[i + 1] as number));
    }
    take[i] = use > skip;
    best[i + 1] = Math.max(use, skip);
  }
  for (let i = links - 1; i >= 0; i -= 1) {
    if (take[i]) {
      active[i] = true;
      i -= 1;
    }
  }
  return active;
}

// ---------- The whole train ----------

export interface CarReport {
  readonly solo: number;
  /** Sum of both neighbors' effects, such as 0.5 or -0.25. */
  readonly neighborBonus: number;
  /** The part of `neighborBonus` that reaches over from two slots away. */
  readonly farBonus: number;
  readonly trinketBonus: number;
  /** What the car's own specialty adds. */
  readonly specialtyBonus: number;
  /** What other cars' specialties add, and which car each comes from. */
  readonly gifts: readonly { readonly from: number; readonly amount: number }[];
  /** Coins per second including neighbors and variety. */
  readonly earnings: number;
}

export interface TrainReport {
  readonly cars: readonly CarReport[];
  /** links[i] joins car i and car i + 1. */
  readonly links: readonly Link[];
  readonly earningTypes: number;
  readonly variety: number;
  readonly total: number;
  /** The same train if where each car stands didn't matter. */
  readonly totalWithoutNeighbors: number;
}

/** With the Traveling Chef aboard, what a Food car gets from the car two slots away. Only good news travels that far. */
function farEffect(cars: readonly Earner[], i: number, other: number): number {
  const car = cars[i];
  const far = cars[other];
  if (!car || !far || CAR[car.kind].type !== 'food') return 0;
  return Math.max(0, pairLink(car.kind, far.kind, false).effect);
}

/** What a car's own specialty adds where it stands. */
function specialtyBonus(cars: readonly Earner[], i: number, s: Specialty, earningTypes: number): number {
  const typeAt = (n: number) => { const c = cars[n]; return c ? CAR[c.kind].type : undefined; };
  let bonus = (s.own ?? 0) + (s.kinds ?? 0) * (earningTypes - 1);
  if (s.first && i === 0) bonus += s.first;
  if (s.last && i === cars.length - 1) bonus += s.last;
  if (s.row) {
    const kinds = new Set([cars[i]?.kind]);
    for (const step of [-1, 1]) for (let n = i + step; typeAt(n) === typeAt(i); n += step) kinds.add(cars[n]?.kind);
    bonus += s.row * (kinds.size - 1);
  }
  const around = (type: CarType, reach: number) => {
    let found = 0;
    for (let n = i - reach; n <= i + reach; n += 1) if (n !== i && typeAt(n) === type) found += 1;
    return found;
  };
  if (s.near) bonus += s.near.each * around(s.near.type, s.near.reach);
  if (s.without && around(s.without.type, s.without.reach) === 0) bonus += s.without.bonus;
  if (s.aboard) {
    const { type, each, most } = s.aboard;
    let others = typeAt(i) === type ? -1 : 0;
    for (const c of cars) if (CAR[c.kind].type === type) others += 1;
    bonus += each * Math.min(most, others);
  }
  return bonus;
}

const NO_GIFTS: CarReport['gifts'] = [];
const MOST_REACH = Math.max(...Object.values(SPECIALTIES).flat().map((s) => s.gift?.reach ?? 0));

/** What the specialties of cars close by add to car i. */
function giftsFor(cars: readonly Earner[], specialties: readonly (Specialty | null)[], i: number): CarReport['gifts'] {
  const { kind } = cars[i] as Earner;
  let gifts: { from: number; amount: number }[] | null = null;
  for (let from = Math.max(0, i - MOST_REACH); from <= i + MOST_REACH; from += 1) {
    const gift = specialties[from]?.gift;
    if (!gift || from === i || Math.abs(from - i) > gift.reach || cars[from]?.kind === kind) continue;
    if (gift.type && gift.type !== CAR[kind].type) continue;
    (gifts ??= []).push({ from, amount: gift.each });
  }
  return gifts ?? NO_GIFTS;
}

function computeTrain(cars: readonly Earner[], perks: Perks): TrainReport {
  const solo = cars.map(soloEarnings);
  const secrets = activeSecrets(cars, solo);
  const specialties = cars.map((c) => specialtyOf(c.kind, c.specialty));
  const special = specialties.some((s) => s !== null);
  const links = secrets.map((on, i) => {
    const link = pairLink((cars[i] as Earner).kind, (cars[i + 1] as Earner).kind, on);
    const calm = perks.drummer || specialties[i]?.calm || specialties[i + 1]?.calm;
    return calm && link.kind === 'penalty' ? NO_LINK : link;
  });
  const earningTypes = new Set(cars.filter((c) => CAR[c.kind].base > 0).map((c) => c.kind)).size;
  const variety = 1 + TUNING.varietyPerType * Math.max(0, earningTypes - 1);
  let total = 0;
  let plain = 0;
  const reports = solo.map((own, i) => {
    const farBonus = perks.chef ? farEffect(cars, i, i - 2) + farEffect(cars, i, i + 2) : 0;
    const neighborBonus = (links[i - 1]?.effect ?? 0) + (links[i]?.effect ?? 0) + farBonus;
    const trinket = cars[i]?.trinket;
    const trinketBonus = (trinket && perks.trinkets[trinket]) ?? 0;
    const specialty = specialties[i];
    const fromSpecialty = specialty ? specialtyBonus(cars, i, specialty, earningTypes) : 0;
    const gifts = special && own > 0 ? giftsFor(cars, specialties, i) : NO_GIFTS;
    const gifted = gifts.reduce((sum, g) => sum + g.amount, 0);
    const earnings = own * Math.max(0, 1 + neighborBonus + trinketBonus + fromSpecialty + gifted) * variety;
    total += earnings;
    plain += own * (1 + trinketBonus + (specialty?.own ?? 0)) * variety;
    return { solo: own, neighborBonus, farBonus, trinketBonus, specialtyBonus: fromSpecialty, gifts, earnings };
  });
  return { cars: reports, links, earningTypes, variety, total, totalWithoutNeighbors: plain };
}

const cache = new WeakMap<readonly Earner[], { readonly perks: Perks; readonly report: TrainReport }>();

/** Full earnings breakdown. Trains are never changed in place, so results are remembered per array. */
export function trainReport(cars: readonly Earner[], perks: Perks = NO_PERKS): TrainReport {
  const known = cache.get(cars);
  if (known?.perks === perks) return known.report;
  const report = computeTrain(cars, perks);
  cache.set(cars, { perks, report });
  return report;
}
