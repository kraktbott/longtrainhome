import { FillGradient } from 'pixi.js';
import type { CarType } from '../content/cars';
import { mix } from './paint';

/** Meadow Line in a soft sunset: violet above, peach at the horizon, and paler than the train. */
export const SKY = [
  { offset: 0, color: 0xadb9dc },
  { offset: 0.45, color: 0xddd7e4 },
  { offset: 0.8, color: 0xf8dfcf },
  { offset: 1, color: 0xfce1c3 },
];
export const SCENE = {
  sun: 0xfff9e9,
  ridges: [0xc4c5dc, 0xb2bacf, 0xa0b2bc, 0x8bab9d] as const,
  trees: 0x869fa8,
  nearTrees: 0x628c7d,
  meadowTop: 0x8caf90,
  meadowBottom: 0x639078,
  bank: 0x578370,
  reeds: 0x507e6a,
  water: [0xdfd8d6, 0xc3c5d8, 0x9eacca] as const,
  shade: 0x4a7067,
  bedTop: 0xdddce0,
  bedBottom: 0xa6a7b3,
  joint: 0x8f90a2,
  rail: 0x4b5665,
  railLit: 0xffffff,
};
/** Cars share one shell style. Color shows the type; the roofline shows which car it is. */
export const SHELL: Record<CarType, { light: number; dark: number; deep: number }> = {
  food: { light: 0xf3c4a5, dark: 0xce8865, deep: 0x8a553d },
  quiet: { light: 0xa5b6dd, dark: 0x6579ac, deep: 0x3f4d73 },
  nature: { light: 0xb2d5bc, dark: 0x689e82, deep: 0x446b59 },
  lively: { light: 0xe7b2c3, dark: 0xb56c8a, deep: 0x744459 },
  neutral: { light: 0xc1c6d2, dark: 0x787f93, deep: 0x4a5361 },
};
export const TRAIN = {
  ink: 0x282c46,
  skirt: 0x3d4260,
  wheel: 0x21243b,
  rim: 0x9aa6b6,
  pearl: 0xfbfaf7,
  pearlShade: 0xcbd1da,
  amber: 0xf7ae61,
  warm: 0xffe3b5,
};
export const LINK = { bonus: 0xffe2a6, secret: 0xe9dcff, penalty: 0x5b4453 };

const gradients = new Map<string, FillGradient>();

/** A top-to-bottom blend across whatever shape it fills. Each blend is made once. */
export function blend(...colors: readonly number[]): FillGradient {
  const key = colors.join();
  let g = gradients.get(key);
  if (!g) {
    g = new FillGradient({
      type: 'linear', start: { x: 0, y: 0 }, end: { x: 0, y: 1 }, textureSpace: 'local',
      colorStops: colors.map((color, i) => ({ offset: i / Math.max(1, colors.length - 1), color })),
    });
    gradients.set(key, g);
  }
  return g;
}

/** Light as it falls on a rounded shell: a bright shoulder, a soft body, a dark turn, and light bouncing back from below. */
export const rounded = (light: number, dark: number): FillGradient =>
  blend(mix(light, 0xffffff, 0.5), mix(light, 0xffffff, 0.14), light, mix(light, dark, 0.45), dark, mix(dark, 0x2b2650, 0.12), mix(dark, light, 0.3));
