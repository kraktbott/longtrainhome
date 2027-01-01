import { Container, Graphics, Sprite } from 'pixi.js';
import { CAR, type CarKind } from '../content/cars';
import { ACCENTS, PAINT } from '../content/looks';
import type { PassengerId } from '../content/finds';
import type { Look } from '../core/finds';
import type { Light } from './daylight';
import { brushFill, glow, mix, steam } from './paint';
import { blend, rounded, SHELL, TRAIN as T } from './palette';

/** Distance between car centers in world units. Every car has the same footprint. */
export const PITCH = 146;
export const CAR_WIDTH = 132;
export const CAR_HEIGHT = 104;

export interface CarView {
  readonly root: Container;
  /** The part above the wheels, which sways. */
  readonly body: Container;
  /** Advances idle motion. `roll` is the distance traveled, in world units. */
  animate(time: number, roll: number, light?: Light): void;
}

type Motion = (time: number) => void;
type Shell = (typeof SHELL)[keyof typeof SHELL];

/** Where the colored shell meets the dark skirt over the wheels. */
const FLOOR = -22;

const shape = (parent: Container): Graphics => parent.addChild(new Graphics());

/** Fills the current path as a rounded, brushed shell with a thin bright edge. */
function shell(g: Graphics, path: (g: Graphics) => Graphics, colors: Shell): void {
  path(g).fill(rounded(colors.light, colors.dark));
  path(g).fill(brushFill());
  path(g).stroke({ width: 1.6, color: colors.deep, alpha: 0.2, alignment: 1 });
  path(g).stroke({ width: 1, color: 0xffffff, alpha: 0.32, alignment: 1 });
}

/** Tinted glass, dark above and warm below where the lamps are. */
function glass(g: Graphics, x: number, y: number, w: number, h: number, r: number): void {
  g.roundRect(x, y, w, h, r).fill(blend(0x3b4860, 0x8d8286, 0xffdba8));
  g.roundRect(x, y, w, h, r).stroke({ width: 1, color: 0xffffff, alpha: 0.35 });
  // A slanted reflection across the pane, and a shadow where the frame overhangs it.
  if (w > 40) g.poly([x + w * 0.58, y + 1, x + w * 0.74, y + 1, x + w * 0.62, y + h - 1, x + w * 0.46, y + h - 1]).fill({ color: 0xffffff, alpha: 0.1 });
  g.roundRect(x + 1, y + 1, w - 2, 4, Math.min(r, 3)).fill({ color: T.ink, alpha: 0.28 });
  if (w > 14) g.moveTo(x + r, y + 2.4).lineTo(x + w - r, y + 2.4).stroke({ width: 1.2, color: 0xffffff, alpha: 0.4, cap: 'round' });
}

/** A soft shadow that grounds the car, and the light its windows spill on the track. */
function grounding(parent: Container, width: number): Sprite {
  const shadow = parent.addChild(new Sprite(steam()));
  shadow.anchor.set(0.5);
  shadow.tint = 0x2b2f55;
  shadow.alpha = 0.5;
  shadow.position.set(0, 5);
  shadow.scale.set((width * 1.3) / 128, 0.17);
  const spill = parent.addChild(new Sprite(glow()));
  spill.anchor.set(0.5);
  spill.tint = T.warm;
  spill.position.set(0, 10);
  spill.scale.set((width * 1.1) / 128, 0.2);
  return spill;
}

/** Warm light from the windows, which comes up as the day goes down. */
function windowGlow(parent: Container, width: number): Sprite {
  const s = parent.addChild(new Sprite(glow()));
  s.anchor.set(0.5);
  s.tint = T.warm;
  s.blendMode = 'add';
  s.position.set(0, -54);
  s.scale.set((width * 1.15) / 128, 0.72);
  s.alpha = 0;
  return s;
}

/** Lamps that breathe rather than blink. */
const flicker = (t: number): number => 0.42 + Math.sin(t * 1.3) * 0.05 + Math.sin(t * 3.7 + 1) * 0.03;

/** A quiet figure behind the glass. */
function passenger(parent: Container, x: number, y: number, phase: number): Motion {
  const g = shape(parent);
  g.circle(0, 0, 3.6).fill({ color: T.ink, alpha: 0.6 });
  g.moveTo(-6.500, 11).quadraticCurveTo(-6.500, 3.800, 0, 3.800).quadraticCurveTo(6.500, 3.800, 6.500, 11).closePath().fill({ color: T.ink, alpha: 0.6 });
  g.position.set(x, y);
  return (t) => { g.x = x + Math.sin(t * 0.5 + phase) * 1.6; };
}

function lamps(g: Graphics, xs: readonly number[], top: number, y: number): void {
  for (const x of xs) {
    g.moveTo(x, top).lineTo(x, y).stroke({ width: 0.8, color: T.warm, alpha: 0.5 });
    g.circle(x, y, 5).fill({ color: T.warm, alpha: 0.25 });
    g.circle(x, y, 2.2).fill(0xfff6e2);
  }
}

function wheels(parent: Container, xs: readonly number[]): (roll: number) => void {
  const radius = 8.5;
  const list = xs.map((x) => {
    const g = shape(parent);
    g.circle(0, 0, radius).fill(T.wheel);
    g.circle(0, 0, radius - 2.2).stroke({ width: 1, color: T.rim, alpha: 0.7 });
    g.moveTo(-4, 0).lineTo(4, 0).stroke({ width: 1.2, color: T.rim, alpha: 0.5, cap: 'round' });
    g.circle(0, 0, 1.6).fill(T.rim);
    g.position.set(x, -radius);
    return g;
  });
  return (roll) => {
    for (const g of list) g.rotation = roll / radius;
  };
}

/** The part all cars share: a dark skirt with one fine line of light. */
function skirt(parent: Container, width: number, line?: number): void {
  const g = shape(parent);
  g.roundRect(-width / 2, FLOOR - 4, width, 14, 6).fill(blend(T.skirt, T.ink));
  g.moveTo(-width / 2 + 8, FLOOR + 4).lineTo(width / 2 - 8, FLOOR + 4).stroke(line === undefined ? { width: 1, color: 0xffffff, alpha: 0.22, cap: 'round' } : { width: 2.6, color: line, cap: 'round' });
}

// ---------- The ten cars. Each has its own roofline so it reads in silhouette. ----------

type Painter = (body: Container, colors: Shell) => Motion[];
const L = -CAR_WIDTH / 2;
const R = CAR_WIDTH / 2;

/** One long, low arch, like a pavilion. */
const tea: Painter = (body, colors) => {
  const g = shape(body);
  shell(g, (p) => p.moveTo(L, FLOOR).lineTo(L, -48).bezierCurveTo(L + 8, -80, -30, -90, 0, -90).bezierCurveTo(30, -90, R - 8, -80, R, -48).lineTo(R, FLOOR).closePath(), colors);
  for (const x of [-36, 0, 36]) {
    g.circle(x, -54, 15.5).fill(blend(0x3b4860, 0x8d8286, 0xffdba8));
    g.circle(x, -54, 15.5).stroke({ width: 1.4, color: 0xffffff, alpha: 0.5 });
  }
  lamps(g, [-36, 0, 36], -69, -61);
  g.roundRect(-7, -95, 14, 6, 3).fill(colors.deep);
  return [passenger(body, -36, -51, 0), passenger(body, 37, -51, 2)];
};

/** A tall block with two rows of sleeping pods. */
const sleeper: Painter = (body, colors) => {
  const g = shape(body);
  shell(g, (p) => p.roundRect(L, -106, CAR_WIDTH, 106 + FLOOR, 16), colors);
  const pods: Graphics[] = [];
  for (const y of [-95, -61]) {
    for (let i = 0; i < 4; i += 1) {
      const x = -55 + i * 28.500;
      g.roundRect(x, y, 24, 25, 9).fill(blend(0x323e5a, 0x4d5b7d));
      const light = shape(body);
      light.roundRect(x, y, 24, 25, 9).fill(blend(0x8d8286, 0xffdba8));
      light.roundRect(x + 5, y + 16, 14, 4, 2).fill({ color: T.ink, alpha: 0.35 });
      pods.push(light);
      const edge = shape(body);
      edge.roundRect(x, y, 24, 25, 9).stroke({ width: 1, color: 0xffffff, alpha: 0.35 });
    }
  }
  // Reading lights dim and brighten, one pod at a time.
  return [(t) => pods.forEach((p, i) => { p.alpha = 0.12 + 0.8 * Math.max(0, Math.sin(t * 0.16 + i * 2.4)); })];
};

/** A clear gable over soft planting. */
const greenhouse: Painter = (body, colors) => {
  const roof = (p: Graphics) => p.moveTo(L + 2, -40).lineTo(L + 2, -68).lineTo(-4, -103).quadraticCurveTo(0, -105, 4, -103).lineTo(R - 2, -68).lineTo(R - 2, -40).closePath();
  const back = shape(body);
  roof(back).fill(blend(0xeaf5f1, 0xb9d8cd));
  const plants = [[-48, 0x5f937a, 26], [-30, 0x7fae8c, 42], [-10, 0x4f826b, 54], [12, 0x8fbb95, 46], [32, 0x5f937a, 38], [49, 0x7fae8c, 25]] as const;
  const leaves = plants.map(([x, color, height]) => {
    const p = shape(body);
    for (const lean of [-0.42, 0, 0.42]) {
      const tip = { x: Math.sin(lean) * height, y: -Math.cos(lean) * height };
      const side = { x: Math.cos(lean) * 6.5, y: Math.sin(lean) * 6.500 };
      p.moveTo(0, 0).quadraticCurveTo(tip.x * 0.5 - side.x, tip.y * 0.5 - side.y, tip.x, tip.y)
        .quadraticCurveTo(tip.x * 0.5 + side.x, tip.y * 0.5 + side.y, 0, 0).fill({ color, alpha: lean ? 0.85 : 1 });
    }
    p.position.set(x, -38);
    return p;
  });
  const front = shape(body);
  roof(front).stroke({ width: 2.4, color: T.pearl, join: 'round' });
  for (const x of [-42, -21, 0, 21, 42]) front.moveTo(x, -104 + Math.abs(x) * 0.56).lineTo(x, -42);
  front.moveTo(L + 2, -68).lineTo(R - 2, -68).stroke({ width: 1.1, color: T.pearl, alpha: 0.85 });
  front.poly([-56, -70, -14, -95, -4, -95, -46, -70]).fill({ color: 0xffffff, alpha: 0.28 });
  shell(front, (p) => p.roundRect(L, -44, CAR_WIDTH, 44 + FLOOR, 7), colors);
  return [(t) => leaves.forEach((p, i) => { p.rotation = Math.sin(t * 0.7 + i * 1.7) * 0.04; })];
};

/** Two flat steps, a wide canopy, and a slim flue. */
const bakery: Painter = (body, colors) => {
  const g = shape(body);
  g.roundRect(37, -114, 11, 40, 4).fill(blend(T.pearlShade, 0x8993a1));
  g.roundRect(34.500, -116, 16, 4, 2).fill(T.ink);
  shell(g, (p) => p.moveTo(L, FLOOR).lineTo(L, -68).quadraticCurveTo(L, -76, L + 8, -76).lineTo(-22, -76).quadraticCurveTo(-14, -76, -14, -84)
    .lineTo(-14, -88).quadraticCurveTo(-14, -96, -6, -96).lineTo(R - 10, -96).quadraticCurveTo(R, -96, R, -86).lineTo(R, FLOOR).closePath(), colors);
  glass(g, -56, -62, 74, 34, 6);
  glass(g, 27, -82, 29, 54, 8);
  g.roundRect(-61, -69, 84, 5, 2.500).fill(T.pearl);
  for (let i = 0; i < 5; i += 1) g.ellipse(-46 + i * 13.500, -33.500, 5.200, 3.600).fill(i % 2 ? 0xb9774a : 0xd59a63);
  g.moveTo(-54, -29.500).lineTo(16, -29.500).stroke({ width: 1.4, color: T.ink, alpha: 0.35 });
  lamps(g, [-38, -19, 0], -62, -52);
  return [passenger(body, 41, -54, 1)];
};

/** Low and solid, with a glowing beacon at the center. */
const guard: Painter = (body, colors) => {
  const halo = shape(body);
  halo.circle(0, -94, 26).fill({ color: T.warm, alpha: 0.16 });
  halo.circle(0, -94, 17).fill({ color: T.warm, alpha: 0.24 });
  const g = shape(body);
  g.roundRect(-9, -108, 18, 44, 9).fill(blend(0xfff6e2, T.amber));
  g.roundRect(-9, -108, 18, 44, 9).stroke({ width: 1.4, color: T.pearl });
  g.roundRect(-12, -111, 24, 6, 3).fill(colors.deep);
  shell(g, (p) => p.moveTo(L, FLOOR).lineTo(L, -56).quadraticCurveTo(L, -66, L + 12, -67).lineTo(-26, -73).lineTo(26, -73).lineTo(R - 12, -67).quadraticCurveTo(R, -66, R, -56).lineTo(R, FLOOR).closePath(), colors);
  glass(g, -54, -56, 32, 15, 7);
  glass(g, 22, -56, 32, 15, 7);
  g.moveTo(0, -64).lineTo(13, -59).lineTo(13, -47).quadraticCurveTo(12, -37, 0, -32).quadraticCurveTo(-12, -37, -13, -47).lineTo(-13, -59).closePath().fill({ color: T.pearl, alpha: 0.92 });
  g.moveTo(-5, -48).lineTo(-1, -44).lineTo(6, -53).stroke({ width: 2.2, color: colors.deep, cap: 'round', join: 'round' });
  return [(t) => { halo.alpha = 0.65 + Math.sin(t * 1.2) * 0.35; }];
};

/** A single sloping roof over a wall of spines. */
const library: Painter = (body, colors) => {
  const g = shape(body);
  shell(g, (p) => p.moveTo(L, FLOOR).lineTo(L, -73).quadraticCurveTo(L, -80, L + 7, -82).lineTo(R - 10, -110).quadraticCurveTo(R, -112, R, -102).lineTo(R, FLOOR).closePath(), colors);
  const spines = [0xf0e4d0, 0xc99f7f, 0x8fa9a1, 0xdcc3a1, 0x7f8db4, 0xb98795];
  g.moveTo(-57, -30).lineTo(-57, -72).lineTo(57, -98).lineTo(57, -30).closePath().fill(blend(0x2f3a55, 0x4c597a));
  for (let i = 0; i < 19; i += 1) {
    const x = -54 + i * 5.750;
    const room = 38 + (x + 57) * 0.227;
    const height = room * (0.66 + ((i * 7) % 5) * 0.065);
    g.roundRect(x, -30 - height, 4.300, height, 1.4).fill({ color: spines[(i * 5) % 6] ?? T.pearl, alpha: 0.92 });
  }
  g.moveTo(-57, -30).lineTo(57, -30).stroke({ width: 1.6, color: T.pearl, alpha: 0.7 });
  return [];
};

/** A roof that moves like a slow wave, over a calm level meter. */
const music: Painter = (body, colors) => {
  const g = shape(body);
  shell(g, (p) => {
    p.moveTo(L, FLOOR).lineTo(L, -78);
    p.bezierCurveTo(L + 12, -102, L + 28, -102, -22, -86).bezierCurveTo(-10, -72, 8, -72, 22, -90).bezierCurveTo(34, -108, R - 10, -108, R, -84);
    return p.lineTo(R, FLOOR).closePath();
  }, colors);
  g.roundRect(-56, -66, 112, 36, 10).fill(blend(0x3a3350, 0x6d5470));
  g.roundRect(-56, -66, 112, 36, 10).stroke({ width: 1, color: 0xffffff, alpha: 0.35 });
  const bars = Array.from({ length: 13 }, (_, i) => {
    const b = shape(body);
    b.roundRect(-2, -12, 4, 24, 2).fill(blend(0xffe9c9, 0xf0b7a6));
    b.position.set(-46 + i * 7.670, -48);
    return b;
  });
  return [(t) => bars.forEach((b, i) => { b.scale.y = 0.24 + 0.7 * Math.abs(Math.sin(t * 0.9 + i * 0.75) * Math.cos(t * 0.37 + i * 0.4)); })];
};

/** Three north-light roofs, one steady wheel. */
const workshop: Painter = (body, colors) => {
  const g = shape(body);
  shell(g, (p) => {
    p.moveTo(L, FLOOR).lineTo(L, -102);
    for (let i = 0; i < 3; i += 1) {
      p.lineTo(L + (i + 1) * 44, -74);
      if (i < 2) p.lineTo(L + (i + 1) * 44, -102);
    }
    return p.lineTo(R, FLOOR).closePath();
  }, colors);
  for (let i = 0; i < 3; i += 1) {
    const x = L + i * 44 + 5;
    g.moveTo(x, -92).lineTo(x + 22, -78).lineTo(x, -78).closePath().fill(blend(0x8d8286, 0xffdba8));
  }
  glass(g, -56, -66, 62, 35, 7);
  g.roundRect(-50, -39, 50, 3, 1.500).fill({ color: T.ink, alpha: 0.5 });
  lamps(g, [-42, -25, -8], -66, -55);
  g.circle(34, -49, 18.500).fill(blend(0x46506a, 0x2d3648));
  g.circle(34, -49, 18.500).stroke({ width: 1, color: 0xffffff, alpha: 0.35 });
  const wheel = shape(body);
  wheel.circle(0, 0, 11).stroke({ width: 2.2, color: T.pearlShade });
  for (let i = 0; i < 12; i += 1) {
    const a = (i * Math.PI) / 6;
    wheel.moveTo(Math.cos(a) * 12, Math.sin(a) * 12).lineTo(Math.cos(a) * 14.500, Math.sin(a) * 14.500);
  }
  wheel.stroke({ width: 2.4, color: T.pearlShade });
  wheel.circle(0, 0, 3.200).fill(T.amber);
  wheel.position.set(34, -49);
  return [passenger(body, -25, -47, 1), (t) => { wheel.rotation = t * 0.45; }];
};

/** One long glass capsule of slow blue light. */
const aquarium: Painter = (body, colors) => {
  const g = shape(body);
  g.roundRect(L, -102, CAR_WIDTH, 72, 36).fill(blend(0xbfe6ea, 0x5fa9b8, 0x2f6d86));
  for (const [x, w] of [[-34, 20], [2, 14], [28, 22]] as const) g.poly([x, -100, x + w, -100, x + w - 18, -36, x - 26, -36]).fill({ color: 0xffffff, alpha: 0.09 });
  for (const [x, h] of [[-42, 18], [-37, 26], [-32, 15], [33, 22], [39, 30], [44, 17]] as const) {
    g.moveTo(x, -36).quadraticCurveTo(x + 5, -36 - h * 0.5, x + 1, -36 - h).stroke({ width: 2.6, color: 0x3f8274, alpha: 0.85, cap: 'round' });
  }
  const fish = ([[0xffc89a, 1, 0], [0xfdf3e4, 0.78, 2.1], [0xf6b0a0, 0.66, 4.2]] as const).map(([color, scale, phase]) => {
    const f = shape(body);
    f.moveTo(12, 0).quadraticCurveTo(2, -6.500, -9, 0).lineTo(-16, -4.500).lineTo(-13.500, 0).lineTo(-16, 4.500).lineTo(-9, 0).quadraticCurveTo(2, 6.500, 12, 0).fill(color);
    return { f, scale, phase };
  });
  const front = shape(body);
  front.roundRect(L, -102, CAR_WIDTH, 72, 36).stroke({ width: 2, color: T.pearl, alpha: 0.9 });
  front.moveTo(-34, -94).lineTo(26, -94).stroke({ width: 3, color: 0xffffff, alpha: 0.6, cap: 'round' });
  shell(front, (p) => p.roundRect(L, -40, CAR_WIDTH, 40 + FLOOR, 7), colors);
  return [(t) => {
    for (const { f, scale, phase } of fish) {
      const a = t * 0.3 + phase;
      f.position.set(Math.sin(a) * 36, -68 + Math.sin(a * 1.7 + phase) * 12);
      // Turning around narrows the fish as if seen from the front.
      const facing = Math.cos(a);
      f.scale.set(Math.sign(facing || 1) * Math.max(0.25, Math.min(1, Math.abs(facing) * 3)) * scale, scale);
    }
  }];
};

/** A clean half sphere, open a little to the sky. */
const observatory: Painter = (body, colors) => {
  const scope = shape(body);
  scope.roundRect(0, -4.500, 56, 9, 4).fill(blend(T.pearl, T.pearlShade));
  scope.roundRect(48, -6, 9, 12, 3).fill(T.ink);
  scope.position.set(8, -80);
  const g = shape(body);
  g.arc(0, -66, 44, Math.PI, 0).closePath().fill(blend(0xffffff, 0xf4f1f4, 0xd3d2e2, 0xb0b3cc));
  g.arc(0, -66, 44, Math.PI, 0).closePath().fill(brushFill());
  g.moveTo(5, -109.500).quadraticCurveTo(14, -108, 20, -105).quadraticCurveTo(29, -88, 30, -66).lineTo(13, -66).quadraticCurveTo(12, -92, 5, -109.500).closePath().fill(blend(0x2d3658, 0x515f8e));
  g.moveTo(-34, -78).quadraticCurveTo(-27, -98, -11, -104).stroke({ width: 2.4, color: 0xffffff, alpha: 0.95, cap: 'round' });
  shell(g, (p) => p.roundRect(L, -68, CAR_WIDTH, 68 + FLOOR, 12), colors);
  g.roundRect(-56, -58, 112, 26, 11).fill(blend(0x232c4d, 0x435084));
  g.roundRect(-56, -58, 112, 26, 11).stroke({ width: 1, color: 0xffffff, alpha: 0.3 });
  g.moveTo(-44, -41).lineTo(-29, -51).lineTo(-13, -44).lineTo(5, -52).moveTo(24, -40).lineTo(40, -49).stroke({ width: 0.8, color: 0xffffff, alpha: 0.35 });
  const stars = [[-44, -41], [-29, -51], [-13, -44], [5, -52], [24, -40], [40, -49], [12, -38], [48, -39]] as const;
  const twinkle = stars.map(([x, y], i) => {
    const s = shape(body);
    s.circle(0, 0, i % 3 === 0 ? 1.900 : 1.300).fill(0xfff6e2);
    s.position.set(x, y);
    return s;
  });
  return [(t) => {
    scope.rotation = -0.78 + Math.sin(t * 0.15) * 0.08;
    twinkle.forEach((s, i) => { s.alpha = 0.65 + Math.sin(t * 1.1 + i * 2.3) * 0.35; });
  }];
};

/** Cars of one type stay in one color family, but no two are the same shade. */
const SHADE: Partial<Record<CarKind, Shell>> = {
  bakery: { light: 0xf6d9a3, dark: 0xd9a357, deep: 0x8d6530 },
  library: { light: 0x8798d0, dark: 0x475594, deep: 0x323d68 },
  observatory: { light: 0xb7aae5, dark: 0x7262b0, deep: 0x453d74 },
  aquarium: { light: 0xa3d2ce, dark: 0x4c9192, deep: 0x326264 },
  workshop: { light: 0xd09ccb, dark: 0x8d5992, deep: 0x583a5b },
};

const PAINTERS: Record<CarKind, Painter> = {
  tea, sleeper, greenhouse, bakery, guard, library, music, workshop, aquarium, observatory,
};

/** Where a wisp of steam rises from, for the cars that make some. */
export const CHIMNEY: Partial<Record<CarKind, { x: number; y: number }>> = {
  tea: { x: 0, y: -98 },
  bakery: { x: 42, y: -120 },
};

const coupler = (parent: Container): void => {
  shape(parent).roundRect(-PITCH / 2 - 4, -21, PITCH + 8, 5, 2.500).fill(T.ink);
};

// ---------- Decorations ----------

/** Where a roof ornament stands on each car. */
const PERCH: Record<CarKind, { x: number; y: number }> = {
  tea: { x: 0, y: -88 }, sleeper: { x: 0, y: -105 }, greenhouse: { x: 0, y: -99 }, bakery: { x: 8, y: -95 }, guard: { x: -38, y: -69 },
  library: { x: 22, y: -101 }, music: { x: 0, y: -76 }, workshop: { x: -40, y: -94 }, aquarium: { x: 0, y: -101 }, observatory: { x: -52, y: -67 },
};

/** Two slim posts and a sagging string of paper lanterns. */
function lanterns(body: Container): Motion {
  const g = shape(body);
  g.moveTo(L + 6, -60).lineTo(L + 6, -126).moveTo(R - 6, -60).lineTo(R - 6, -126).stroke({ width: 2, color: T.ink, alpha: 0.75, cap: 'round' });
  g.moveTo(L + 6, -125).quadraticCurveTo(0, -106, R - 6, -125).stroke({ width: 1.2, color: T.ink, alpha: 0.7 });
  const colors = [0xf4a67c, 0xf6cf86, 0xec9b9b, 0xf6cf86, 0xf4a67c];
  const list = colors.map((color, i) => {
    const t = (i + 1) / 6;
    const lamp = body.addChild(new Container());
    const halo = lamp.addChild(new Sprite(glow()));
    halo.anchor.set(0.5);
    halo.y = 8;
    halo.scale.set(0.3);
    shape(lamp).ellipse(0, 8, 6, 7.5).fill(blend(0xfff0cf, color)).roundRect(-3, -0.5, 6, 2, 1).fill(T.ink).roundRect(-3, 14.500, 6, 2, 1).fill(T.ink);
    lamp.position.set(L + 6 + (CAR_WIDTH - 12) * t, -125 + 4 * 9.5 * t * (1 - t));
    return lamp;
  });
  return (t) => list.forEach((lamp, i) => { lamp.rotation = Math.sin(t * 1.3 + i * 0.9) * 0.1; });
}

/** A clear dome with a tiny winter inside. */
function snowGlobe(body: Container, kind: CarKind): Motion {
  const { x, y } = PERCH[kind];
  const globe = body.addChild(new Container());
  globe.position.set(x, y);
  const g = shape(globe);
  g.arc(0, 0, 25, Math.PI, 0).closePath().fill(blend(0xeaf4ff, 0xa9c5e4));
  g.poly([-13, 0, -7, -14, -1, 0]).fill(0x6f9f8c).poly([2, 0, 9, -18, 16, 0]).fill(0x83b39c);
  g.ellipse(0, -0.5, 24, 3.500).fill(0xffffff);
  const flakes = Array.from({ length: 9 }, () => shape(globe).circle(0, 0, 1.100).fill(0xffffff));
  const front = shape(globe);
  front.arc(0, 0, 25, Math.PI, 0).stroke({ width: 1.6, color: 0xffffff, alpha: 0.9 });
  front.moveTo(-17, -9).quadraticCurveTo(-13, -18, -5, -21).stroke({ width: 2, color: 0xffffff, alpha: 0.9, cap: 'round' });
  front.roundRect(-28, -1, 56, 5, 2.500).fill(blend(T.pearl, T.pearlShade));
  return (t) => flakes.forEach((f, i) => {
    const fall = (t * 0.12 + i * 0.31) % 1;
    const reach = Math.sqrt(1 - (1 - fall) ** 2) * 20;
    f.position.set(Math.sin(i * 2.4 + t * 0.4) * reach, -23 + fall * 21);
  });
}

function windowBoxes(body: Container): void {
  const g = shape(body);
  for (const x of [-42, 0, 42]) {
    for (let i = 0; i < 7; i += 1) g.circle(x - 13 + i * 4.300, -33 - (i % 2) * 2, 3.600).fill(i % 2 ? 0x6f9f78 : 0x86b58a);
    [0xf2a5a8, 0xffe2a8, 0xfff6ee, 0xe2b4e4].forEach((color, i) => g.circle(x - 11 + i * 7.300, -36 - (i % 2) * 2.500, 2.600).fill(color));
    g.roundRect(x - 17, -32, 34, 8, 2.500).fill(blend(0xc98f66, 0x8f5b40));
  }
}

function copperTrim(body: Container): void {
  const g = shape(body);
  g.roundRect(L, FLOOR - 13, CAR_WIDTH, 10, 3).fill({ color: 0x6d3c27, alpha: 0.35 });
  g.moveTo(L + 3, FLOOR - 8);
  for (let i = 0; i < 9; i += 1) g.quadraticCurveTo(L + 3 + (i + 0.5) * 14, FLOOR - 8 + (i % 2 ? 8 : -8), L + 3 + (i + 1) * 14, FLOOR - 8);
  g.stroke({ width: 2.4, color: 0xe7a678 });
  for (const y of [FLOOR - 13, FLOOR - 2.5]) g.moveTo(L + 1, y).lineTo(R - 1, y);
  g.stroke({ width: 1.8, color: 0xc97c4f });
  for (const x of [L + 2, R - 2]) g.moveTo(x, FLOOR - 13).lineTo(x, -62).stroke({ width: 2.6, color: 0xd08a5c, cap: 'round' });
}

/** A small owl of brass, keeping watch. */
function owl(body: Container): Motion {
  const o = body.addChild(new Container());
  o.position.set(40, -69);
  const g = shape(o);
  g.moveTo(-8, 0).lineTo(-8, -15).lineTo(-6, -20).lineTo(-3, -17).lineTo(3, -17).lineTo(6, -20).lineTo(8, -15).lineTo(8, 0).closePath().fill(blend(0xe8c48a, 0x9a6d38));
  g.circle(-3.500, -12, 3).fill(0xfff3d4).circle(3.500, -12, 3).fill(0xfff3d4).circle(-3.500, -12, 1.200).fill(T.ink).circle(3.500, -12, 1.200).fill(T.ink);
  return (t) => { o.scale.x = Math.sin(t * 0.3) > 0 ? 1 : -1; };
}

export interface Dress {
  readonly look?: Look;
  readonly owl?: boolean;
}

export function createCar(kind: CarKind, phase = 0, dress: Dress = {}): CarView {
  const { look = {} } = dress;
  const type = SHELL[CAR[kind].type];
  const root = new Container();
  const spill = grounding(root, CAR_WIDTH);
  coupler(root);
  const spin = wheels(root, [-44, -24, 24, 44]);
  const body = root.addChild(new Container());
  // A painted car keeps a line in its type's color, so neighbors can still be read at a glance.
  skirt(body, CAR_WIDTH, look.paint ? type.light : undefined);
  const motions = PAINTERS[kind](body, look.paint ? PAINT[look.paint] : SHADE[kind] ?? type);
  const accent = ACCENTS.find((a) => a.id === look.accent);
  if (accent) shape(body).roundRect(L + 1, FLOOR - 7, CAR_WIDTH - 2, 4.500, 2).fill(accent.color);
  if (look.trim === 'copper') copperTrim(body);
  if (look.trim === 'boxes') windowBoxes(body);
  if (look.roof === 'snowglobe') motions.push(snowGlobe(body, kind));
  if (look.roof === 'lanterns') motions.push(lanterns(body));
  if (dress.owl) motions.push(owl(body));
  const shine = windowGlow(root, CAR_WIDTH);
  const animate = (time: number, roll: number, light?: Light) => {
    spin(roll);
    for (const m of motions) m(time + phase);
    const lamp = flicker(time + phase);
    const night = light?.night ?? 0;
    spill.alpha = lamp * (1 + night * 1.2);
    shine.alpha = lamp * night * 1.5;
    const day = light?.train ?? 0xffffff;
    // Aurora paint drifts between green and violet.
    body.tint = look.paint === 'aurora' ? mix(day, mix(0xbffbe0, 0xf1c4ff, 0.5 + Math.sin(time * 0.35 + phase) * 0.5), 0.5) : day;
  };
  animate(0, 0);
  return { root, body, animate };
}

export const ENGINE_WIDTH = 176;

/** A smooth nose, facing right. Its center is the world origin. Pearl, or moonlight once it is found. */
export function createEngine(moonlight = false, riders: readonly PassengerId[] = []): CarView {
  const root = new Container();
  const spill = grounding(root, ENGINE_WIDTH);
  const spin = wheels(root, [-62, -42, 28, 48]);
  const body = root.addChild(new Container());
  const g = shape(body);
  const hull = (p: Graphics) => p.moveTo(-86, FLOOR + 8).lineTo(-86, -78).quadraticCurveTo(-86, -90, -74, -90).lineTo(8, -90)
    .bezierCurveTo(52, -90, 86, -58, 97, -30).quadraticCurveTo(101, -14, 88, -14).closePath();
  hull(g).fill(moonlight ? blend(0xf3f6ff, 0xc9d4ff, 0x93a4ec, 0x5f6cc0, 0x4a53a0) : blend(0xffffff, 0xfdfbf8, 0xeceaf0, 0xc5c6d6, 0xb0b4c8));
  hull(g).fill(brushFill());
  hull(g).stroke({ width: 1.2, color: 0xffffff, alpha: 0.8 });
  g.moveTo(-86, -34).lineTo(95, -34).quadraticCurveTo(101, -14, 88, -14).lineTo(-86, -14).closePath().fill(blend(T.skirt, T.ink));
  g.moveTo(-86, -37).lineTo(93.500, -37).stroke({ width: 2.4, color: moonlight ? 0xfff0bd : T.amber });
  // Windshield
  g.moveTo(24, -82).bezierCurveTo(48, -79, 68, -65, 79, -48).lineTo(42, -48).quadraticCurveTo(29, -48, 27, -60).closePath().fill(blend(0x3b4860, 0x6e7488, 0xe9c79c));
  g.moveTo(31, -78).bezierCurveTo(48, -75, 62, -65, 71, -54).stroke({ width: 1.3, color: 0xffffff, alpha: 0.5, cap: 'round' });
  glass(g, -74, -78, 88, 26, 11);
  g.roundRect(78, -31, 15, 4, 2).fill(0xfff6e2);
  if (moonlight) {
    for (const [x, y, size] of [[-58, -84, 1.3], [-30, -46, 1.5], [-4, -42, 1], [18, -44, 1.6], [48, -41, 1.1], [-66, -44, 1]] as const) g.star(x, y, 4, size * 2.4, size * 0.7).fill({ color: 0xffffff, alpha: 0.9 });
  }
  const people = riders.some((id) => id !== 'fox') ? [passenger(body, -4, -66, 2)] : [passenger(body, -52, -66, 0), passenger(body, -12, -66, 2)];
  // Passengers ride up front, where they can be seen.
  const inside = riders.filter((id) => id !== 'fox');
  inside.forEach((id, i) => {
    const r = shape(body);
    const x = -64 + i * 20;
    const skin = { conductor: 0xe9b995, chef: 0xc98f6b, drummer: 0xf0c9a6 }[id];
    r.moveTo(-7, 11).quadraticCurveTo(-7, 3, 0, 3).quadraticCurveTo(7, 3, 7, 11).closePath().fill({ conductor: 0x4b5580, chef: 0xfaf7f2, drummer: 0x8a72bd }[id]);
    r.circle(0, -1, 4.2).fill(skin);
    if (id === 'conductor') r.roundRect(-4.8, -6.5, 9.6, 3.6, 1.4).fill(0x35406c).rect(-5.5, -3.6, 11, 1.1).fill(T.amber);
    if (id === 'chef') r.circle(-2.6, -7, 2.8).fill(0xffffff).circle(2.6, -7, 2.8).fill(0xffffff).circle(0, -8.4, 3).fill(0xffffff).rect(-3.6, -6.5, 7.2, 3).fill(0xffffff);
    if (id === 'drummer') r.moveTo(5, 6).lineTo(10, 1).moveTo(-5, 6).lineTo(-9, 1).stroke({ width: 1.3, color: 0xf4d6a4, cap: 'round' });
    r.position.set(x, -64);
    people.push((t) => { r.y = -64 + (id === 'drummer' ? Math.abs(Math.sin(t * 2.2)) * -1.4 : Math.sin(t * 0.7 + i * 2) * 0.5); });
  });
  if (riders.includes('fox')) {
    const f = shape(body);
    f.ellipse(-44, -95, 15, 7).fill(blend(0xf0ac78, 0xcf7d4b));
    f.circle(-33, -95, 6).fill(0xe79a63).poly([-36, -99, -35, -105, -31.500, -100]).fill(0xcf7d4b).poly([-31, -100, -28.500, -105, -28, -98]).fill(0xcf7d4b);
    f.moveTo(-58, -95).quadraticCurveTo(-60, -87, -42, -89.500).stroke({ width: 5, color: 0xe79a63, cap: 'round' }).circle(-41, -89.500, 2.600).fill(0xfff2e2);
    people.push((t) => { f.scale.y = 1 + Math.sin(t * 1.1) * 0.02; });
  }
  const shine = windowGlow(root, ENGINE_WIDTH);
  const beam = root.addChild(new Sprite(glow()));
  beam.anchor.set(0, 0.5);
  beam.position.set(66, -26);
  beam.scale.set(2.6, 0.42);
  beam.blendMode = 'add';
  const animate = (time: number, roll: number, light?: Light) => {
    spin(roll);
    for (const p of people) p(time);
    const night = light?.night ?? 0;
    spill.alpha = flicker(time) * (1 + night * 1.2);
    shine.alpha = flicker(time) * night * 1.4;
    beam.alpha = night * 0.5;
    body.tint = moonlight ? mix(light?.train ?? 0xffffff, 0xffffff, 0.6) : light?.train ?? 0xffffff;
  };
  animate(0, 0);
  return { root, body, animate };
}

/** A pane of light that shows where the next car can go. */
export function createEmptySlot(): Container {
  const root = new Container();
  coupler(root);
  wheels(root, [-44, -24, 24, 44]);
  skirt(root, CAR_WIDTH);
  const g = shape(root);
  g.roundRect(L + 5, -92, CAR_WIDTH - 10, 60, 16).fill({ color: 0xffffff, alpha: 0.22 });
  g.roundRect(L + 5, -92, CAR_WIDTH - 10, 60, 16).stroke({ width: 1.4, color: 0xffffff, alpha: 0.85 });
  g.moveTo(-8, -62).lineTo(8, -62).moveTo(0, -70).lineTo(0, -54).stroke({ width: 2.2, color: 0xffffff, cap: 'round' });
  return root;
}
