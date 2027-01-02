import { CARS, SECRET_PAIRS } from '../content/cars';
import { FIND, FINDS, type FindId } from '../content/finds';
import { STAMP_NUMBERS as N, STAMPS, type StampId } from '../content/stamps';
import { TUNING } from '../content/tuning';
import { trainReport } from './economy';
import { aboard, perksFor } from './finds';
import type { GameState } from './game';

const earningKinds = CARS.filter((c) => c.base > 0).length;

/** Whether each goal is met right now. The postcard is stamped when one is made. */
const MET: Readonly<Record<StampId, (s: GameState) => boolean>> = {
  company: (s) => links(s).some((l) => l.effect > 0),
  five: (s) => s.stats.longestTrain >= 5,
  ten: (s) => s.stats.longestTrain >= 10,
  twenty: (s) => s.stats.longestTrain >= 20,
  everything: (s) => new Set(s.train.filter((c) => c.kind !== 'guard').map((c) => c.kind)).size >= earningKinds,
  peace: (s) => s.train.length >= N.peaceCars && links(s).every((l) => l.effect >= 0),
  secret: (s) => s.pairsFound.length > 0,
  secrets: (s) => s.pairsFound.length >= SECRET_PAIRS.length,
  level25: (s) => topLevel(s) >= N.levels[0],
  level75: (s) => topLevel(s) >= N.levels[1],
  paint: (s) => s.train.some((c) => c.look?.paint),
  named: (s) => s.trainName !== '',
  charm100: (s) => s.stats.bestCharm >= N.charm[0],
  charm300: (s) => s.stats.bestCharm >= N.charm[1],
  colors: (s) => new Set(s.train.flatMap((c) => c.look?.paint ?? [])).size >= N.colors,
  finds: (s) => findsOwned(s) >= N.finds,
  collector: (s) => findsOwned(s) >= FINDS.length,
  legend: (s) => Object.keys(s.collection.found).some((id) => FIND[id as FindId].rarity === 'legendary'),
  cabin: (s) => aboard(s).length >= N.cabin,
  guarded: (s) => s.stats.encountersWon >= N.guarded,
  wild: (s) => s.stats.trips.wild >= N.wild,
  served: (s) => s.stats.requestsServed >= N.served,
  talents: (s) => s.train.filter((c) => c.specialty).length >= N.talents,
  stop10: (s) => s.stops >= N.stops,
  gate: (s) => s.goalReached,
  postcard: () => false,
};

const links = (s: GameState) => trainReport(s.train, perksFor(s.collection, s.train.length)).links;
const topLevel = (s: GameState): number => Math.max(0, ...s.train.map((c) => c.level), ...s.storage.map((c) => c.level));

export const findsOwned = (s: GameState): number => Object.keys(s.collection.found).length;

/** Kilometers travelled, for records and postcards. */
export const distanceOf = (s: GameState): number => (s.stats.activeSeconds * TUNING.metersPerSecond) / 1000;

/** Goals met since stamps were last handed out. */
export const newStamps = (state: GameState): StampId[] =>
  STAMPS.map((s) => s.id).filter((id) => !state.stamps.includes(id) && MET[id](state));
