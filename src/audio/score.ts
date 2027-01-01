import type { CarType } from '../content/cars';

/** What the band is playing to. */
export interface Mood {
  /** How many cars of each type are aboard. */
  readonly cars: Readonly<Record<CarType, number>>;
  /** 0 by day, 1 at night. */
  readonly night: number;
  readonly travelling: boolean;
}

export type Voice = 'pad' | 'bass' | 'bell' | 'pluck' | 'air' | 'low' | 'shaker' | 'wood';

export interface Note {
  readonly voice: Voice;
  /** In steps from the start of the phrase. */
  readonly step: number;
  /** MIDI number. Percussion ignores it. */
  readonly pitch: number;
  readonly level: number;
}

/** A phrase is one chord held for two slow bars. */
export const STEPS = 16;
export const STEP_SECONDS = 0.46;

interface Chord {
  readonly root: number;
  readonly tones: readonly number[];
  readonly next: readonly number[];
}

/** Warm chords in D major. Each leads to a few others, so the order keeps changing. */
export const CHORDS: readonly Chord[] = [
  { root: 38, tones: [57, 61, 64, 66], next: [1, 2, 4, 5] },
  { root: 35, tones: [57, 62, 66, 69], next: [2, 4, 3] },
  { root: 43, tones: [55, 59, 62, 66], next: [0, 3, 4, 0] },
  { root: 45, tones: [57, 62, 64, 69], next: [0, 1, 2] },
  { root: 40, tones: [55, 59, 62, 66], next: [3, 2, 0] },
  { root: 42, tones: [57, 61, 64, 69], next: [2, 1] },
];
const MELODY = [69, 71, 74, 76, 78, 81, 83, 86] as const;

const pick = <T>(list: readonly T[], r: number, otherwise: T): T => list[Math.min(list.length - 1, Math.floor(r * list.length))] ?? otherwise;

/** How strongly a type's layer plays. One car is enough to hear, and more add less and less. */
export const layer = (count: number): number => (count <= 0 ? 0 : Math.min(1, 0.45 + 0.2 * (count - 1)));

export class Composer {
  private chord = 0;
  private place = 3;

  constructor(private readonly random: () => number) {}

  /** The next phrase. Nothing repeats on a schedule, so there is no loop to notice. */
  phrase(mood: Mood): Note[] {
    const r = this.random;
    const chord = CHORDS[this.chord] ?? { root: 38, tones: [57, 61, 64], next: [0] };
    this.chord = pick(chord.next, r(), 0);
    const day = 1 - mood.night;
    const notes: Note[] = [];
    const add = (voice: Voice, step: number, pitch: number, level: number) => notes.push({ voice, step, pitch, level });

    chord.tones.forEach((t, i) => add('pad', i * 0.15, t, 0.5 + 0.2 * day));
    add('bass', 0, chord.root, 0.7);
    if (r() < 0.5) add('bass', 10, chord.root + 7, 0.4);

    // A sparse melody that wanders by small steps and often rests.
    const rest = mood.night * 0.45;
    for (const step of [2, 4, 6, 7, 10, 12, 14]) {
      if (r() > 0.42 - rest * 0.5) continue;
      this.place = Math.max(0, Math.min(MELODY.length - 1, this.place + Math.round((r() - 0.5) * 4)));
      add('bell', step, (MELODY[this.place] ?? 74) - (mood.night > 0.6 ? 12 : 0), 0.35 + r() * 0.3);
    }

    const food = layer(mood.cars.food);
    if (food) for (let s = 0; s < STEPS; s += 2) if (r() < 0.72 - mood.night * 0.3) add('pluck', s + (r() < 0.2 ? 1 : 0), pick(chord.tones, r(), 62) + (r() < 0.3 ? 12 : 0), food * (0.35 + r() * 0.3));
    const nature = layer(mood.cars.nature);
    if (nature) for (const t of chord.tones.slice(1, 3)) add('air', r() * 3, t + 12, nature * 0.6);
    const quiet = layer(mood.cars.quiet);
    if (quiet) {
      add('low', 1, chord.root + 12, quiet * 0.7);
      add('low', 9, (chord.tones[0] ?? 57) - 12, quiet * 0.5);
    }
    const lively = layer(mood.cars.lively) * (1 - mood.night * 0.5);
    if (lively) {
      for (let s = 1; s < STEPS; s += 2) add('shaker', s, 0, lively * (s % 4 === 3 ? 0.5 : 0.28));
      for (const s of [3, 6, 11, 14]) if (r() < 0.55) add('wood', s, r() < 0.5 ? 74 : 69, lively * 0.4);
    }
    return notes.sort((a, b) => a.step - b.step);
  }
}
