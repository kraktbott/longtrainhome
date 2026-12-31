import { FillGradient } from 'pixi.js';
import type { CarType } from '../content/cars';

/** Meadow Line in still morning light: pale, misty, and quieter than the train. */
export const SKY = [
  { offset: 0, color: 0x9db3cf },
  { offset: 0.45, color: 0xcfd8e2 },
  { offset: 0.8, color: 0xf3e2d3 },
  { offset: 1, color: 0xf8dcc4 },
];
export const SCENE = {
  sun: 0xfffaf0,
  ridges: [0xb9c5d3, 0xa7b9c4, 0x92abae, 0x7a998f] as const,
  trees: 0x86a3a0,
  nearTrees: 0x64877c,
  meadowTop: 0x86a48f,
  meadowBottom: 0x5f8374,
  bank: 0x55786b,
  reeds: 0x4f7467,
  water: [0xc3d0d8, 0xa4bac9, 0x7f9bb0] as const,
  shade: 0x47685f,
  bedTop: 0xd3d6d8,
  bedBottom: 0x9ba4a8,
  joint: 0x87929a,
  rail: 0x4b5665,
  railLit: 0xffffff,
};
/** Cars share one shell style. Color shows the type; the roofline shows which car it is. */
export const SHELL: Record<CarType, { light: number; dark: number; deep: number }> = {
  food: { light: 0xecc3a6, dark: 0xc48766, deep: 0x8a553d },
  quiet: { light: 0xa3b2d3, dark: 0x64759f, deep: 0x3f4d73 },
  nature: { light: 0xb1cfbb, dark: 0x6b9881, deep: 0x446b59 },
  lively: { light: 0xdfb0bf, dark: 0xa86c85, deep: 0x744459 },
  neutral: { light: 0xbcc3cc, dark: 0x747e8c, deep: 0x4a5361 },
};
export const TRAIN = {
  ink: 0x263041,
  skirt: 0x3a4557,
  wheel: 0x1f2735,
  rim: 0x9aa6b6,
  pearl: 0xfbfaf7,
  pearlShade: 0xcbd1da,
  amber: 0xf2b765,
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
