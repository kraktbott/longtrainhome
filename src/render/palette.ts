import { FillGradient } from 'pixi.js';
import type { CarType } from '../content/cars';

/** Meadow Line in a soft sunset: violet above, peach at the horizon, and paler than the train. */
export const SKY = [
  { offset: 0, color: 0xa6a4e2 },
  { offset: 0.45, color: 0xe8c1dc },
  { offset: 0.8, color: 0xffcdb2 },
  { offset: 1, color: 0xffdca6 },
];
export const SCENE = {
  sun: 0xfff6dc,
  ridges: [0xc8b4e0, 0xb0a5d6, 0x9aa6c0, 0x86b296] as const,
  trees: 0x8799b6,
  nearTrees: 0x5f957f,
  meadowTop: 0x97c391,
  meadowBottom: 0x6ba67f,
  bank: 0x5a9678,
  reeds: 0x53906f,
  water: [0xffd3bd, 0xdcbbde, 0xa29fdc] as const,
  shade: 0x4f7f74,
  bedTop: 0xefe6ef,
  bedBottom: 0xb9abc6,
  joint: 0x9c8db0,
  rail: 0x4b5665,
  railLit: 0xffffff,
};
/** Cars share one shell style. Color shows the type; the roofline shows which car it is. */
export const SHELL: Record<CarType, { light: number; dark: number; deep: number }> = {
  food: { light: 0xffc7a3, dark: 0xe08a63, deep: 0x8a553d },
  quiet: { light: 0xa9bdf0, dark: 0x6680c4, deep: 0x3f4d73 },
  nature: { light: 0xb4e0bf, dark: 0x62a983, deep: 0x446b59 },
  lively: { light: 0xf6b5ca, dark: 0xcc6d93, deep: 0x744459 },
  neutral: { light: 0xc9cbdc, dark: 0x7f82a0, deep: 0x4a5361 },
};
export const TRAIN = {
  ink: 0x2b2650,
  skirt: 0x433d70,
  wheel: 0x241f45,
  rim: 0x9aa6b6,
  pearl: 0xfbfaf7,
  pearlShade: 0xcbd1da,
  amber: 0xff9f5a,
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
