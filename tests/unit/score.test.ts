import { describe, expect, it } from 'vitest';
import { Composer, layer, type Mood, type Voice } from '../../src/audio/score';
import { Dice } from '../../src/core/rng';

const NONE = { food: 0, quiet: 0, nature: 0, lively: 0, neutral: 0 };
const play = (mood: Partial<Mood>, phrases = 200) => {
  const dice = new Dice(5);
  const composer = new Composer(() => dice.next());
  return Array.from({ length: phrases }, () => composer.phrase({ cars: NONE, night: 0, travelling: false, ...mood }));
};
const voices = (mood: Partial<Mood>) => new Set(play(mood).flat().map((n) => n.voice));

describe('the music', () => {
  it('adds a layer for each type aboard and none for types that are not', () => {
    const base: Voice[] = ['pad', 'bass', 'bell'];
    expect(voices({})).toEqual(new Set(base));
    expect(voices({ cars: { ...NONE, food: 1 } })).toEqual(new Set([...base, 'pluck']));
    expect(voices({ cars: { ...NONE, nature: 1 } })).toEqual(new Set([...base, 'air']));
    expect(voices({ cars: { ...NONE, quiet: 1 } })).toEqual(new Set([...base, 'low']));
    expect(voices({ cars: { ...NONE, lively: 1 } })).toEqual(new Set([...base, 'shaker', 'wood']));
  });

  it('never grows louder than a full layer', () => {
    expect(layer(0)).toBe(0);
    expect(layer(2)).toBeGreaterThan(layer(1));
    expect(layer(50)).toBe(1);
  });

  it('stays in D major', () => {
    const scale = new Set([2, 4, 6, 7, 9, 11, 1]);
    const all = play({ cars: { food: 4, quiet: 4, nature: 4, lively: 0, neutral: 1 } }).flat();
    for (const n of all) expect(scale.has(n.pitch % 12), `${n.voice} ${n.pitch}`).toBe(true);
  });

  it('is sparser at night', () => {
    const cars = { food: 2, quiet: 2, nature: 2, lively: 2, neutral: 0 };
    expect(play({ cars, night: 1 }).flat().length).toBeLessThan(play({ cars }).flat().length * 0.9);
  });

  it('does not fall into a loop', () => {
    const phrases = play({ cars: { ...NONE, food: 2 } }).map((p) => JSON.stringify(p));
    expect(new Set(phrases).size).toBe(phrases.length);
  });
});
