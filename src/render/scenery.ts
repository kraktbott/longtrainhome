import { Container, Graphics, Sprite, Texture, TilingSprite } from 'pixi.js';
import { css, dab, disc, glow, mix, picture, seeded, steam, stroke, type Random } from './paint';
import type { SceneryId } from '../content/routes';
import type { Light } from './daylight';
import { blend, SCENE as C, SKY } from './palette';

/**
 * Scenery is measured in units: the rails sit 432 units below the top of the window. Each layer
 * is painted once at that size and scaled to fit, so resizing never repaints anything.
 */
const RAIL = 432;
/** Layers repeat after this many units. Every hill wave fits it a whole number of times. */
const TILE = 1920;

type Height = (x: number) => number;

const wave = (parts: readonly (readonly [cycles: number, height: number, phase: number])[]): Height => (x) =>
  parts.reduce((y, [cycles, height, phase]) => y + Math.sin((x / TILE) * Math.PI * 2 * cycles + phase) * height, 0);

interface Hill {
  /** Picture height, with the lowest point at the bottom. */
  readonly tall: number;
  /** Height of the crest above the picture's bottom edge. */
  readonly crest: Height;
  readonly color: number;
  /** Color the slope fades into where mist gathers. */
  readonly foot: number;
  readonly seed: number;
  readonly strokes: number;
  /** Painted pixels per unit. Misty far hills need fewer. */
  readonly detail?: number;
  readonly trees?: { readonly groups: number; readonly size: number; readonly color: number; readonly spread: number };
}

/** Paints something near a tile edge a second time on the far side, so the seam never shows. */
function wrapped(x: number, reach: number, paint: (x: number) => void): void {
  paint(x);
  if (x < reach) paint(x + TILE);
  if (x > TILE - reach) paint(x - TILE);
}

/** A slim tree built from small leaf strokes, lit from the left where the sun is. */
function paintTree(c: CanvasRenderingContext2D, x: number, y: number, s: number, color: number, seed: number): void {
  const r = seeded(seed);
  const tall = 52 * s;
  const wide = (8 + (seed % 5)) * s;
  stroke(c, r, x, y - 3 * s, 14 * s, 2.4 * s, Math.PI / 2, mix(color, 0x4a3b48, 0.55), 0.8);
  for (let i = 0; i < 64; i += 1) {
    const up = r();
    const half = wide * Math.sin(Math.PI * (0.1 + up * 0.86)) ** 0.75;
    const side = r() * 2 - 1;
    const lit = side < -0.15 && r() > 0.35;
    const shade = lit ? mix(color, 0xffe9cf, 0.18 + r() * 0.2) : mix(color, 0x3f4f6e, r() * 0.24);
    stroke(c, r, x + side * half * 0.8, y - 5 * s - up * tall, (7 + r() * 7) * s, 3.6 * s, -Math.PI / 2 + side * 0.4, shade, 0.5);
  }
}

function paintHill(hill: Hill): Texture {
  const { tall, crest, color, foot, seed } = hill;
  return picture(TILE, tall, (c) => {
    const r = seeded(seed);
    const top: Height = (x) => tall - crest(x);
    if (hill.trees) {
      const { groups, size, color: leaf, spread } = hill.trees;
      for (let i = 0; i < groups; i += 1) {
        const start = r() * TILE;
        const count = 3 + Math.floor(r() * 4);
        for (let n = 0; n < count; n += 1) {
          const x = (start + n * spread * (0.6 + r() * 0.8)) % TILE;
          const s = size * (0.65 + r() * 0.6);
          const own = Math.floor(r() * 1e6) + 1;
          wrapped(x, 40, (at) => paintTree(c, at, top(x) + 6 * size, s, leaf, own));
        }
      }
    }
    // Loose touches along the crest keep the edge from looking cut out.
    for (let i = 0; i < 230; i += 1) {
      const x = r() * TILE;
      const own = Math.floor(r() * 1e6) + 1;
      const slope = Math.atan((top(x + 4) - top(x - 4)) / 8);
      wrapped(x, 60, (at) => stroke(c, seeded(own), at, top(x) + 1.5, 26 + (own % 40), 5, slope, color, 0.5));
    }
    c.beginPath();
    c.moveTo(0, tall);
    for (let x = 0; x <= TILE; x += 6) c.lineTo(x, top(x));
    c.lineTo(TILE, tall);
    c.closePath();
    const fill = c.createLinearGradient(0, tall * 0.1, 0, tall);
    fill.addColorStop(0, css(color));
    fill.addColorStop(1, css(foot));
    c.fillStyle = fill;
    c.fill();
    // From here on, paint only where something is already painted.
    c.globalCompositeOperation = 'source-atop';
    for (let i = 0; i < hill.strokes; i += 1) {
      const x = r() * TILE;
      const down = r() ** 1.4;
      const y = top(x) + 4 + down * (tall - top(x));
      const slope = Math.atan((top(x + 6) - top(x - 6)) / 12) * (1 - down * 0.8);
      const pick = r();
      const tone = pick > 0.62 ? mix(color, 0xfff0dd, 0.5) : pick > 0.3 ? mix(color, 0x6470a0, 0.3) : mix(color, 0xf2b6a0, 0.38);
      const own = Math.floor(r() * 1e6) + 1;
      wrapped(x, 130, (at) => stroke(c, seeded(own), at, y, 50 + (own % 110), 6 + (own % 13), slope, tone, 0.16 * (1 - down * 0.6)));
    }
    // Evening light on slopes that face the sun.
    for (let x = 0; x < TILE; x += 9) {
      const facing = top(x - 6) - top(x + 6);
      if (facing > 0.6) dab(c, x, top(x) + 7, 22, 9, 0xfff0d8, Math.min(0.24, facing * 0.05));
    }
  }, hill.detail);
}

function paintSky(): Texture {
  return picture(1280, 480, (c) => {
    const r = seeded(12);
    const fill = c.createLinearGradient(0, 0, 0, 480);
    for (const { offset, color } of SKY) fill.addColorStop(offset, css(color));
    c.fillStyle = fill;
    c.fillRect(0, 0, 1280, 480);
    const at = (t: number): number => {
      const i = SKY.findIndex((s) => s.offset >= t);
      const b = SKY[Math.max(1, i)];
      const a = SKY[Math.max(1, i) - 1];
      return a && b ? mix(a.color, b.color, (t - a.offset) / (b.offset - a.offset)) : 0xffffff;
    };
    // Each stroke borrows its color from a little higher or lower, which blends the bands by hand.
    for (let i = 0; i < 520; i += 1) {
      const y = r() * 480;
      const borrowed = at(Math.max(0, Math.min(1, y / 480 + (r() - 0.5) * 0.3)));
      stroke(c, r, r() * 1280, y, 120 + r() * 300, 12 + r() * 26, (r() - 0.5) * 0.09, borrowed, 0.2);
    }
  }, 0.6);
}

/** A long cloud: layered strokes, bright on top and warm underneath. */
function paintCloud(seed: number): Texture {
  return picture(460, 90, (c) => {
    const r = seeded(seed);
    for (let i = 0; i < 95; i += 1) {
      const across = r() * 2 - 1;
      const thick = 1 - across * across;
      const down = r() * 2 - 1;
      const color = down < 0 ? 0xfffaf3 : mix(0xfbe3da, 0xd9cfe6, r());
      stroke(c, r, 230 + across * 165, 46 + down * 21 * thick, 50 + r() * 95, 5 + thick * 9, (r() - 0.5) * 0.07, color, 0.15);
    }
  }, 1);
}

function paintMeadow(): Texture {
  return picture(TILE, 74, (c) => {
    const r = seeded(63);
    const fill = c.createLinearGradient(0, 0, 0, 74);
    fill.addColorStop(0, css(C.meadowTop));
    fill.addColorStop(1, css(C.meadowBottom));
    c.fillStyle = fill;
    c.fillRect(0, 0, TILE, 74);
    for (let i = 0; i < 900; i += 1) {
      const x = r() * TILE;
      const y = r() * 74;
      const pick = r();
      const tone = pick > 0.6 ? mix(C.meadowTop, 0xfff0c4, 0.42) : pick > 0.25 ? C.meadowBottom : mix(C.meadowBottom, 0x4b5b86, 0.4);
      const own = Math.floor(r() * 1e6) + 1;
      wrapped(x, 60, (at) => stroke(c, seeded(own), at, y, 14 + (own % 38), 3 + (own % 5), ((own % 7) - 3) * 0.05, tone, 0.24));
    }
  });
}

/** The near bank: soft grass, small flowers, and a loose edge where it meets the water. */
function paintBank(): Texture {
  return picture(TILE, 44, (c) => {
    const r = seeded(5);
    // A solid strip under the loose strokes, so water never shows through above the edge.
    c.fillStyle = css(mix(C.bank, C.meadowBottom, 0.3));
    c.fillRect(0, 32, TILE, 6);
    for (let i = 0; i < 420; i += 1) {
      const x = r() * TILE;
      const own = Math.floor(r() * 1e6) + 1;
      wrapped(x, 40, (at) => stroke(c, seeded(own), at, 34 + (own % 6), 22 + (own % 34), 5, 0, mix(C.bank, own % 2 ? 0x3f5f72 : 0xb8d09a, 0.22), 0.55));
    }
    for (let i = 0; i < 620; i += 1) {
      const x = r() * TILE;
      const long = 6 + r() * 15;
      const tone = mix(C.reeds, r() > 0.5 ? 0xd9e3a6 : 0x3f5f72, r() * 0.42);
      const lean = (r() - 0.45) * 0.7;
      wrapped(x, 20, (at) => {
        c.strokeStyle = css(tone, 0.72);
        c.lineWidth = 1.1 + (long % 1);
        c.beginPath();
        c.moveTo(at, 36);
        c.quadraticCurveTo(at, 36 - long * 0.6, at + lean * long, 36 - long);
        c.stroke();
      });
    }
    const petals = [0xffe6b8, 0xf6bfae, 0xe3cdf0, 0xfffaf0];
    for (let i = 0; i < 110; i += 1) {
      const x = r() * TILE;
      const y = 20 + r() * 14;
      const size = 1.3 + r() * 1.5;
      const color = petals[Math.floor(r() * petals.length)] ?? 0xffffff;
      wrapped(x, 6, (at) => dab(c, at, y, size * 1.6, size * 1.4, color, 0.95));
    }
  });
}

/** One clump of tall reeds, which sways as a whole. */
function paintReeds(seed: number): Texture {
  return picture(60, 64, (c) => {
    const r: Random = seeded(seed);
    for (let i = 0; i < 15; i += 1) {
      const x = 30 + (r() - 0.5) * 20;
      const long = 24 + r() * 34;
      const tip = x + (r() - 0.4) * 20;
      const tone = mix(C.reeds, r() > 0.5 ? 0xe2dca4 : 0x3f5f72, 0.12 + r() * 0.35);
      c.strokeStyle = css(tone, 0.85);
      c.lineWidth = 1.2 + r();
      c.beginPath();
      c.moveTo(x, 64);
      c.quadraticCurveTo(x, 64 - long * 0.65, tip, 64 - long);
      c.stroke();
      if (i % 4 === 0) stroke(c, r, tip, 64 - long, 9, 2.6, -1.4, mix(0xb98d6a, 0xf0d8a8, r() * 0.6), 0.8);
    }
  }, 2);
}

function paintWater(): Texture {
  return picture(TILE, 330, (c) => {
    const r = seeded(88);
    const [near, middle, far] = C.water;
    const fill = c.createLinearGradient(0, 0, 0, 330);
    fill.addColorStop(0, css(near));
    fill.addColorStop(0.4, css(middle));
    fill.addColorStop(1, css(far));
    c.fillStyle = fill;
    c.fillRect(0, 0, TILE, 330);
    for (let i = 0; i < 620; i += 1) {
      const close = r();
      const y = close ** 1.5 * 330;
      const x = r() * TILE;
      const pick = r();
      const tone = pick > 0.62 ? mix(near, 0xfff6ea, 0.5) : pick > 0.3 ? mix(far, 0x7f86bd, 0.4) : mix(middle, 0xf6cdb8, 0.45);
      const own = Math.floor(r() * 1e6) + 1;
      wrapped(x, 200, (at) => stroke(c, seeded(own), at, y, 40 + close * (60 + (own % 130)), 3 + close * 11, 0, tone, 0.18));
    }
  }, 1);
}

/** Thin bright ripples that slide over the water and the reflection in it. */
function paintRipples(seed: number): Texture {
  return picture(TILE, 330, (c) => {
    const r = seeded(seed);
    for (let i = 0; i < 130; i += 1) {
      const close = r();
      const x = r() * TILE;
      const own = Math.floor(r() * 1e6) + 1;
      wrapped(x, 170, (at) => stroke(c, seeded(own), at, 6 + close ** 1.4 * 320, 24 + close * (own % 190), 2 + close * 2.4, 0, 0xfffaf4, 0.2));
    }
  }, 1);
}

/** Scattered stars, denser toward the top. */
function paintStars(): Texture {
  return picture(1280, 400, (c) => {
    const r = seeded(404);
    for (let i = 0; i < 230; i += 1) {
      const size = 0.7 + r() ** 4 * 1.7;
      dab(c, r() * 1280, r() ** 1.5 * 380, size * 1.5, size * 1.5, r() > 0.75 ? 0xffe9c4 : 0xffffff, 0.45 + r() * 0.55);
    }
  }, 1.5);
}

/** Poppies, drawn small for the meadow and large for the bank. */
function paintPoppies(size: number, tall: number, count: number): Texture {
  return picture(TILE, tall, (c) => {
    const r = seeded(700 + count);
    for (let i = 0; i < count; i += 1) {
      const y = 5 + r() * (tall - 10);
      const wide = size * (1.5 + (y / tall) * 1.3) * (0.8 + r() * 0.4);
      const color = r() > 0.25 ? 0xea7f6c : 0xf9b596;
      const stem = size * 5;
      wrapped(r() * TILE, 12, (x) => {
        if (size > 1) dab(c, x, y + stem / 2, 0.9, stem / 2, 0x4c7c62, 0.7);
        dab(c, x, y, wide * 1.35, wide, color, 0.95);
        dab(c, x, y + wide * 0.2, wide * 0.4, wide * 0.35, 0x54385a, 0.7);
      });
    }
  }, size > 1 ? 2 : 1.5);
}

function paintPlace(id: Exclude<SceneryId, 'poppies'>): Texture {
  return picture(TILE, 200, (c) => {
    // Feet stand 28 units above the rails, on the slope behind the train.
    c.translate(0, 28);
    const r = seeded(700 + id.length * 31);
    const each = (count: number, reach: number, paint: (x: number, own: number) => void): void => {
      for (let i = 0; i < count; i += 1) {
        const x = ((i + 0.15 + r() * 0.7) / count) * TILE;
        const own = Math.floor(r() * 1e6) + 1;
        wrapped(x, reach, (at) => paint(at, own));
      }
    };
    switch (id) {
      case 'birches':
        each(44, 40, (x, own) => {
          const q = seeded(own);
          const tall = 66 + q() * 36;
          for (let i = 0; i < 34; i += 1) stroke(c, q, x + (q() - 0.5) * 30, 112 - tall * (0.45 + q() * 0.6), 9 + q() * 8, 4.5, 1.2 + q(), mix(0x9dbb8e, q() > 0.5 ? 0xeee3a6 : 0x6f9a86, q() * 0.6), 0.5);
          stroke(c, q, x, 116 - tall * 0.42, tall * 0.86, 3.6, Math.PI / 2 + (q() - 0.5) * 0.08, 0xfaf6f2, 0.95);
          for (let i = 0; i < 6; i += 1) stroke(c, q, x + (q() - 0.5) * 2, 112 - q() * tall * 0.7, 3, 1.4, 0, 0x565873, 0.7);
        });
        break;
      case 'orchard':
        each(26, 50, (x, own) => {
          const q = seeded(own);
          stroke(c, q, x, 106, 22, 4, Math.PI / 2, 0x86695a, 0.85);
          for (let i = 0; i < 70; i += 1) {
            const a = q() * 6.28;
            const far = Math.sqrt(q());
            const lit = Math.cos(a) * far < -0.1;
            stroke(c, q, x + Math.cos(a) * far * 23, 78 + Math.sin(a) * far * 19, 11, 5, q() * 3, mix(0x7ba583, lit ? 0xf0e6ae : 0x567d78, q() * 0.45), 0.5);
          }
          for (let i = 0; i < 11; i += 1) dab(c, x + (q() - 0.5) * 38, 66 + q() * 26, 2.500, 2.500, 0xf0977e, 0.95);
        });
        break;
      case 'windmills':
        for (const [x, s] of MILLS) {
          c.save();
          c.translate(x, 122);
          c.scale(s, s);
          const g = c.createLinearGradient(-14, 0, 14, 0);
          g.addColorStop(0, '#fffaf3');
          g.addColorStop(1, '#cfc7da');
          c.fillStyle = g;
          c.beginPath();
          c.moveTo(-13, 0);
          c.lineTo(-7.5, -58);
          c.lineTo(7.5, -58);
          c.lineTo(13, 0);
          c.fill();
          c.fillStyle = '#8d7fa8';
          c.beginPath();
          c.moveTo(-10, -57);
          c.quadraticCurveTo(0, -76, 10, -57);
          c.fill();
          c.fillStyle = '#ffe3b5';
          c.fillRect(-3, -40, 6, 8);
          c.restore();
        }
        break;
    }
  });
}

/** Where the windmills stand, and how large. */
const MILLS = [[210, 1.35], [520, 1.05], [960, 1.5], [1290, 1.1], [1660, 1.3]] as const;

const paintBlades = (): Texture => picture(80, 80, (c) => {
  c.translate(40, 40);
  for (let i = 0; i < 4; i += 1) {
    c.rotate(Math.PI / 2);
    c.fillStyle = 'rgba(255,250,243,0.92)';
    c.fillRect(1, -36, 8, 30);
    c.strokeStyle = '#7d7299';
    c.lineWidth = 1.6;
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(0, -38);
    c.stroke();
  }
}, 2);

interface Layer {
  readonly view: TilingSprite;
  /** 1 moves with the rails; far layers move slower. */
  readonly speed: number;
  /** Units from the rails to the picture's top edge. */
  readonly top: number;
  readonly tall: number;
}

interface Drifter {
  readonly view: Sprite;
  readonly speed: number;
  readonly x: number;
  readonly y: number;
  readonly size: readonly [x: number, y: number];
}

interface Bird {
  readonly view: Container;
  readonly wings: readonly [Graphics, Graphics];
  readonly offset: number;
}

/** Units from the rails to the waterline. */
const SHORE = 44;

export class Scenery {
  /** Water painted below the window's edge, for when the view is raised. */
  static readonly SPARE = 150;

  readonly back = new Container();
  /** Drawn over the train, from the waterline down. */
  readonly front = new Container();
  /** Holds the train's reflection, between the water and its ripples. */
  readonly mirror = new Container();
  private readonly sky: Sprite;
  private readonly halo = new Sprite(glow());
  private readonly sun = new Sprite(disc());
  private readonly shine = new Sprite(steam());
  private readonly layers: Layer[] = [];
  private readonly drifters: Drifter[] = [];
  private readonly reeds: { view: Sprite; x: number; y: number; phase: number }[] = [];
  private readonly birds: Bird[] = [];
  private readonly land = new Container();
  private readonly flock = new Container();
  private readonly stars = new Sprite(paintStars());
  private readonly moon = new Sprite(disc());
  /** A place can stand on the near hill, in the meadow, and along the bank. */
  private readonly placeLayer = new Container();
  private readonly fieldLayer = new Container();
  private readonly bankLayer = new Container();
  private readonly places = new Map<SceneryId, readonly Container[]>();
  private readonly blades: { view: Sprite; x: number; size: number }[] = [];
  private readonly fireflies: { view: Sprite; x: number; y: number; phase: number }[] = [];
  private place: SceneryId | null = null;
  private width = 1;
  private screenHeight = 1;
  private unit = 1;
  private railY = 1;

  /** `simple` leaves out mist and extra ripples for slow computers. */
  constructor(simple: boolean) {
    this.sky = this.back.addChild(new Sprite(paintSky()));
    this.halo.anchor.set(0.5);
    this.sun.anchor.set(0.5);
    this.shine.anchor.set(0.5, 0);
    this.moon.anchor.set(0.5);
    this.moon.tint = 0xf4f1ff;
    // The lights in the sky keep their own brightness, so they sit apart from the tinted land.
    this.back.addChild(this.stars, this.halo, this.moon, this.sun, this.land);

    const r = seeded(77);
    const clouds = [3, 19, 58].map(paintCloud);
    for (let i = 0; i < 8; i += 1) {
      const s = 0.55 + r() * 0.8;
      this.drift(clouds[i % 3] ?? steam(), 1.5 + r() * 3, r() * 2600, 55 + r() * 150, [s, s * (0.7 + r() * 0.3)], 0.9);
    }

    const [first, second, third, fourth] = C.ridges;
    const haze = 0xf6e6de;
    this.hill(0.015, 40, {
      tall: 290, crest: wave([[2, 26, 0], [3, 16, 1.4], [7, 5, 2]]), color: first, foot: haze, seed: 11, strokes: 520, detail: 0.9,
    }, 190);
    if (!simple) this.fog(-190, 120, 0.4, [1.5, 4]);
    this.hill(0.045, 40, {
      tall: 218, crest: wave([[2, 20, 2], [5, 8, 0.4], [11, 2, 0]]), color: second, foot: haze, seed: 23, strokes: 520, detail: 1,
    }, 128);
    for (let i = 0; i < 3; i += 1) this.addBird(i);
    this.land.addChild(this.flock);
    if (!simple) this.fog(-120, 90, 0.4, [3, 6]);
    this.hill(0.11, 20, {
      tall: 176, crest: wave([[2, 11, 1], [3, 7, 0], [9, 2, 1]]), color: third, foot: mix(third, haze, 0.75), seed: 37, strokes: 460,
      trees: { groups: 9, size: 0.62, color: C.trees, spread: 15 },
    }, 74);
    if (!simple) this.fog(-62, 70, 0.34, [6, 10]);
    this.hill(0.3, 20, {
      tall: 172, crest: wave([[2, 6, 0.5], [3, 4, 2]]), color: fourth, foot: C.meadowTop, seed: 53, strokes: 420,
      trees: { groups: 6, size: 1.2, color: C.nearTrees, spread: 34 },
    }, 32);
    this.land.addChild(this.placeLayer);
    this.layer(this.land, paintMeadow(), 1, -10, 74);
    this.land.addChild(this.fieldLayer);

    this.layer(this.front, paintWater(), 0.5, SHORE, 330);
    this.front.addChild(this.shine, this.mirror);
    this.layer(this.front, paintRipples(7), 1.15, SHORE, 330).alpha = 0.55;
    if (!simple) this.layer(this.front, paintRipples(91), 0.8, SHORE, 330).alpha = 0.5;
    this.layer(this.front, paintBank(), 1.02, SHORE - 34, 44);
    this.front.addChild(this.bankLayer);
    const clumps = [4, 27, 66].map(paintReeds);
    for (let i = 0; i < 9; i += 1) {
      const view = this.front.addChild(new Sprite(clumps[i % 3] ?? steam()));
      view.anchor.set(0.5, 1);
      this.reeds.push({ view, x: r() * TILE, y: SHORE + 3 + r() * 6, phase: r() * 6 });
    }
    for (let i = 0; i < 18; i += 1) {
      const view = this.front.addChild(new Sprite(glow()));
      view.anchor.set(0.5);
      view.blendMode = 'add';
      view.tint = 0xf6ffb8;
      this.fireflies.push({ view, x: r() * TILE, y: SHORE - 46 + r() * 52, phase: r() * 20 });
    }
  }

  private layer(parent: Container, texture: Texture, speed: number, top: number, tall: number): TilingSprite {
    const view = parent.addChild(new TilingSprite({ texture, width: 1, height: 1 }));
    this.layers.push({ view, speed, top, tall });
    return view;
  }

  /** Brings in a place's own scenery, painting it the first time it is needed. */
  visit(place: SceneryId | null): void {
    if (place === this.place) return;
    this.place = place;
    if (!place || this.places.has(place)) return;
    const fresh = (parent: Container): Container => {
      const view = parent.addChild(new Container());
      view.alpha = 0;
      return view;
    };
    const views: Container[] = [];
    if (place === 'poppies') {
      views.push(fresh(this.fieldLayer), fresh(this.bankLayer));
      this.layer(views[0] ?? this.land, paintPoppies(1, 30, 420), 1, -28, 30);
      this.layer(views[1] ?? this.front, paintPoppies(2, 32, 210), 1.02, SHORE - 31, 32);
    } else {
      const view = fresh(this.placeLayer);
      views.push(view);
      this.layer(view, paintPlace(place), 0.55, -172, 200);
      for (const [x, size] of place === 'windmills' ? MILLS : []) {
        const blades = view.addChild(new Sprite(this.bladeArt));
        blades.anchor.set(0.5);
        this.blades.push({ view: blades, x, size });
      }
    }
    this.places.set(place, views);
    this.fit();
  }

  private readonly bladeArt = paintBlades();

  /** `base` is the crest's average height above the rails; the picture runs `below` units past them. */
  private hill(speed: number, below: number, hill: Hill, base: number): void {
    const lift = base + below;
    const raised: Hill = { ...hill, crest: (x) => lift + hill.crest(x) };
    this.layer(this.land, paintHill(raised), speed, below - hill.tall, hill.tall);
  }

  private drift(texture: Texture, speed: number, x: number, y: number, size: readonly [number, number], alpha: number): void {
    const view = this.land.addChild(new Sprite(texture));
    view.anchor.set(0.5);
    view.alpha = alpha;
    this.drifters.push({ view, speed, x, y, size });
  }

  /** Slow banks of mist between two hills. */
  private fog(y: number, thick: number, alpha: number, speeds: readonly [number, number]): void {
    const r = seeded(Math.round(thick * 13 + speeds[0] * 7));
    for (let i = 0; i < 4; i += 1) {
      this.drift(steam(), speeds[0] + r() * (speeds[1] - speeds[0]), i * 650 + r() * 300, RAIL + y + 60 + r() * 26, [6 + r() * 4, thick / 105], alpha);
    }
  }

  private addBird(i: number): void {
    const view = this.flock.addChild(new Container());
    const wing = (side: 1 | -1) => view.addChild(
      new Graphics().moveTo(0, 0).quadraticCurveTo(side * 5, -4, side * 11, -1).quadraticCurveTo(side * 5, -1.6, 0, 0.8).fill({ color: 0x5a5c80, alpha: 0.75 }),
    );
    view.position.set(i * 26 - (i % 2) * 6, (i % 2) * 13 + i * 3);
    view.scale.set(0.9 - i * 0.12);
    this.birds.push({ view, wings: [wing(1), wing(-1)], offset: i * 1.9 });
  }

  /** Y of the waterline in screen pixels. */
  get shore(): number {
    return this.railY + SHORE * this.unit;
  }

  /** Fits everything to the window. `railY` is where the rails sit on screen. */
  resize(width: number, height: number, railY: number): void {
    const unit = railY / RAIL;
    this.width = width;
    this.screenHeight = height;
    this.unit = unit;
    this.railY = railY;
    this.sky.setSize(width, railY);
    this.halo.position.set(width * 0.3, railY * 0.47);
    this.halo.scale.set(unit * 5.2);
    this.halo.alpha = 0.8;
    this.sun.position.copyFrom(this.halo.position);
    this.sun.scale.set(unit * 0.62);
    this.moon.scale.set(unit * 0.36);
    const depth = height - this.shore;
    this.shine.position.set(this.halo.x, this.shore - depth * 0.15);
    this.shine.scale.set(unit * 1.3, (depth / 128) * 1.1);
    this.shine.alpha = 0.4;
    this.shine.tint = C.sun;
    this.stars.setSize(width, railY * 0.92);
    this.fit();
  }

  /** Sizes every layer to the window. */
  private fit(): void {
    const { unit, railY, width } = this;
    const depth = this.screenHeight - this.shore;
    for (const { view, top, tall } of this.layers) {
      view.position.set(0, Math.floor(railY + top * unit));
      const water = tall === 330;
      view.setSize(width, water ? depth + Scenery.SPARE : Math.ceil(tall * unit));
      view.tileScale.set((TILE * unit) / view.texture.width, (water ? (depth + Scenery.SPARE + 4) / view.texture.height : (tall * unit) / view.texture.height));
    }
    for (const { view, y, size } of this.drifters) {
      view.y = y * unit;
      view.scale.set(size[0] * unit, size[1] * unit);
    }
    for (const reed of this.reeds) {
      reed.view.scale.set((unit / 2) * 0.95);
      reed.view.y = railY + reed.y * unit;
    }
    this.flock.scale.set(unit);
  }

  /** `distance` is how far the train has rolled, in pixels. `still` stops everything that moves on its own. */
  update(distance: number, time: number, still: boolean, light: Light, dt: number): void {
    const { unit, width, railY } = this;
    this.land.tint = light.land;
    this.land.tint = light.land;
    this.sky.tint = light.sky;
    this.front.tint = light.land;
    const { night, sunk } = light;
    this.sun.y = railY * (0.47 + sunk * 0.42);
    this.halo.y = railY * (0.47 + sunk * 0.3);
    this.halo.alpha = 0.8 * (1 - night);
    this.stars.visible = night > 0.3;
    this.stars.alpha = Math.max(0, night * 1.5 - 0.5);
    this.moon.visible = this.stars.visible;
    this.moon.alpha = this.stars.alpha;
    this.moon.position.set(width * 0.72, railY * (0.52 - 0.28 * night));
    this.shine.x = night > 0.6 ? this.moon.x : this.sun.x;
    for (const [id, views] of this.places) for (const view of views) {
      view.alpha += ((id === this.place ? 1 : 0) - view.alpha) * Math.min(1, dt * 0.9);
      view.visible = view.alpha > 0.01;
    }
    const mills = (distance * 0.55) % (TILE * unit);
    for (const { view, x, size } of this.blades) {
      view.position.set((((x * unit - mills) % (TILE * unit)) + TILE * unit) % (TILE * unit), railY + (-22 - 62 * size) * unit);
      view.scale.set((unit * size) / 2);
      view.rotation = still ? 0.4 : time * 0.5 + x;
    }
    for (const { view, x, y, phase } of this.fireflies) {
      const loop = TILE * unit;
      view.visible = night > 0.4;
      view.x = ((((x + (still ? 0 : Math.sin(time * 0.4 + phase) * 24)) * unit - distance) % loop) + loop) % loop;
      view.y = railY + (y + (still ? 0 : Math.sin(time * 0.7 + phase * 2) * 9)) * unit;
      view.scale.set(unit * 0.11);
      view.alpha = night * (still ? 0.7 : Math.max(0, Math.sin(time * 1.1 + phase)) ** 2);
    }
    for (const { view, speed } of this.layers) view.tilePosition.x = -((distance * speed) % (TILE * unit));
    const span = width + 1500 * unit;
    for (const { view, x, speed } of this.drifters) view.x = ((((x - (still ? 0 : time * speed)) * unit) % span) + span) % span - 750 * unit;
    this.shine.alpha = (0.4 - night * 0.12) * (1 - Math.max(0, 1 - Math.abs(night - 0.6) * 5)) + (still ? 0 : Math.sin(time * 0.5) * 0.05);
    for (const { view, x, phase } of this.reeds) {
      const loop = TILE * unit;
      view.x = ((((x * unit - distance * 1.02) % loop) + loop) % loop) - 40 * unit;
      view.skew.x = still ? 0 : Math.sin(time * 0.9 + phase) * 0.07 + Math.sin(time * 2.1 + phase * 2) * 0.02;
    }
    // Three birds cross the sky, then leave it empty for a while.
    const crossing = ((time * 17 + 500) % 2600) - 200;
    this.flock.visible = !still && night < 0.4;
    this.flock.position.set(crossing * unit, (150 + Math.sin(time * 0.23) * 22) * unit);
    for (const { wings, offset } of this.birds) {
      const glide = Math.sin(time * 0.45 + offset) > 0.1;
      const beat = glide ? 0.1 : Math.sin(time * 7 + offset) * 0.5;
      wings[0].rotation = -beat;
      wings[1].rotation = beat;
    }
  }
}

/** A smooth raised guideway with fine joints, in world units so it scales with the train. */
export function createTrack(length: number): { view: Container; update: (roll: number) => void } {
  const JOINT = 73;
  const view = new Container();
  view.addChild(new Graphics().rect(-length, 3, length * 2, 15).fill(blend(C.bedTop, C.bedBottom)));
  view.addChild(new Graphics().rect(-length, 18, length * 2, 4).fill({ color: C.shade, alpha: 0.4 }).rect(-length, 22, length * 2, 7).fill({ color: C.shade, alpha: 0.18 }));
  const joints = view.addChild(new Graphics());
  for (let x = -length; x < length; x += JOINT) joints.rect(x, 4, 1.4, 14);
  joints.fill({ color: C.joint, alpha: 0.7 });
  view.addChild(new Graphics().rect(-length, 0, length * 2, 4).fill(C.rail).rect(-length, 0, length * 2, 1).fill({ color: C.railLit, alpha: 0.7 }));
  return { view, update: (roll) => { joints.x = -(roll % JOINT); } };
}
