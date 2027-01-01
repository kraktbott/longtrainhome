import { ENCOUNTER_TUNING as T, type EncounterKind } from '../content/routes';
import { carCharm } from './finds';
import type { Car } from './game';

export interface EncounterReport {
  readonly kind: EncounterKind;
  readonly danger: number;
  /** Average protection across the targeted cars. */
  readonly defense: number;
  readonly won: boolean;
  /** Share of the cargo lost, from 0 to 0.5. */
  readonly lost: number;
  /** Ids of the cars they go for, front to back. */
  readonly targets: readonly number[];
}

export const dangerAt = (stops: number, multiplier: number): number => T.dangerBase * T.dangerGrowth ** stops * multiplier;

export const guardPower = (level: number): number => T.guardBase * T.guardGrowth ** (level - 1);

const reach = (guard: Car): number => (guard.trinket === 'owl' ? T.owlReach : T.guardReach);

/** Protection every car gets from all guards together. */
export function protection(train: readonly Car[]): number[] {
  return train.map((_, i) => train.reduce((sum, guard, g) =>
    guard.kind === 'guard' ? sum + guardPower(guard.level) * (Math.abs(g - i) <= reach(guard) ? 1 : T.farShare) : sum, 0));
}

/** Positions of the longest run of cars no guard stands close to, or the whole train if there is none. */
function unguardedRun(train: readonly Car[]): number[] {
  const near = train.map((_, i) => train.some((g, n) => g.kind === 'guard' && Math.abs(n - i) <= reach(g)));
  let best: number[] = [];
  let run: number[] = [];
  near.forEach((covered, i) => {
    run = covered ? [] : [...run, i];
    if (run.length > best.length) best = run;
  });
  return best.length ? best : train.map((_, i) => i);
}

function targetsOf(train: readonly Car[], kind: EncounterKind): number[] {
  if (train.length === 0) return [];
  switch (kind) {
    case 'bandits': return train.length === 1 ? [0] : [0, train.length - 1];
    case 'storm': return unguardedRun(train);
    case 'moths': {
      // The car nearest the engine wins a tie, so the answer can always be read off the train.
      const charm = train.map(carCharm);
      return [charm.indexOf(Math.max(...charm))];
    }
  }
}

/** What happens if this encounter meets this train. There are no hidden dice. */
export function meet(train: readonly Car[], kind: EncounterKind, danger: number): EncounterReport {
  const targets = targetsOf(train, kind);
  const power = protection(train);
  const defense = targets.length ? targets.reduce((sum, i) => sum + (power[i] ?? 0), 0) / targets.length : 0;
  const won = defense >= danger;
  return {
    kind, danger, defense, won,
    lost: won ? 0 : T.maxLoss * (1 - defense / danger),
    targets: targets.flatMap((i) => (train[i] ? [train[i].id] : [])),
  };
}

export type Forecast = 'safe' | 'risky' | 'loss';

export const forecast = (report: EncounterReport): Forecast =>
  report.won ? 'safe' : report.defense >= report.danger * T.riskyShare ? 'risky' : 'loss';
