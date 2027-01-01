import { mix } from './paint';

/** How the world is lit at one moment. Everything is a soft tint over the same painted scenery. */
export interface Light {
  readonly sky: number;
  readonly land: number;
  readonly train: number;
  /** 0 by day, 1 at night. Lamps and stars follow it. */
  readonly night: number;
  /** How far the sun has sunk, from 0 (up) to 1 (gone). */
  readonly sunk: number;
}

/** One full day takes about 12 minutes. */
export const DAY_SECONDS = 720;

type Key = readonly [at: number, light: Light];
const DAY: Light = { sky: 0xffffff, land: 0xffffff, train: 0xffffff, night: 0, sunk: 0 };
const NIGHT: Light = { sky: 0x6872b4, land: 0x7480bb, train: 0xb9bee4, night: 1, sunk: 1 };
const KEYS: readonly Key[] = [
  [0, DAY],
  [0.28, DAY],
  [0.38, { sky: 0xffeedd, land: 0xfff1de, train: 0xfff8ee, night: 0.12, sunk: 0.35 }],
  [0.47, { sky: 0xe9bfcf, land: 0xd9bcd2, train: 0xf0e0ec, night: 0.5, sunk: 1 }],
  [0.56, NIGHT],
  [0.8, NIGHT],
  [0.9, { sky: 0xe2cde6, land: 0xd3cbe6, train: 0xeee8f4, night: 0.35, sunk: 0.8 }],
  [1, DAY],
];

export function lightAt(time: number): Light {
  const t = (time / DAY_SECONDS) % 1;
  const i = Math.max(1, KEYS.findIndex(([at]) => at >= t));
  const [from, a] = KEYS[i - 1] as Key;
  const [to, b] = KEYS[i] as Key;
  const raw = (t - from) / (to - from);
  const s = raw * raw * (3 - 2 * raw);
  return {
    sky: mix(a.sky, b.sky, s), land: mix(a.land, b.land, s), train: mix(a.train, b.train, s),
    night: a.night + (b.night - a.night) * s, sunk: a.sunk + (b.sunk - a.sunk) * s,
  };
}
