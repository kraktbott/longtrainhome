import { Container, FillGradient, Graphics, Sprite, Texture } from 'pixi.js';
import { SCENE as C, SKY } from './palette';

/** Scenery repeats after this many pixels. Every hill wave fits it a whole number of times. */
const TILE = 2880;

interface Layer {
  readonly view: Container;
  /** 1 moves with the rails; far layers move slower. */
  readonly speed: number;
}

/** Repeatable scatter so scenery looks the same every time. */
function scatter(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

const wave = (parts: readonly (readonly [cycles: number, height: number, phase: number])[]) => (x: number) =>
  parts.reduce((y, [cycles, height, phase]) => y + Math.sin((x / TILE) * Math.PI * 2 * cycles + phase) * height, 0);

function ridge(g: Graphics, height: (x: number) => number, color: number, depth: number): void {
  const points: number[] = [];
  for (let x = -2; x <= TILE + 2; x += 12) points.push(x, -height(x));
  g.poly([...points, TILE + 2, depth, -2, depth]).fill(color);
}

/** Draws one tile twice, side by side, so it can slide forever. */
function repeating(paint: (g: Graphics) => void, width: number): Container {
  const view = new Container();
  const first = new Graphics();
  paint(first);
  for (let i = 0; i <= Math.ceil(width / TILE); i += 1) {
    const copy = new Graphics(first.context);
    copy.x = i * TILE;
    view.addChild(copy);
  }
  return view;
}

function roundTree(g: Graphics, x: number, y: number, s: number, dark: number, lit: number): void {
  g.roundRect(x - 2.5 * s, y - 20 * s, 5 * s, 22 * s, 2).fill(0x6b5548);
  g.circle(x, y - 34 * s, 18 * s).circle(x - 11 * s, y - 25 * s, 13 * s).circle(x + 12 * s, y - 25 * s, 13 * s).fill(dark);
  g.circle(x + 5 * s, y - 39 * s, 11 * s).circle(x + 14 * s, y - 28 * s, 7 * s).fill(lit);
}

function poplar(g: Graphics, x: number, y: number, s: number, dark: number, lit: number): void {
  g.ellipse(x, y - 34 * s, 9 * s, 34 * s).fill(dark);
  g.ellipse(x + 3 * s, y - 38 * s, 4 * s, 25 * s).fill(lit);
}

function cottage(g: Graphics, x: number, y: number, s: number): void {
  g.rect(x - 16 * s, y - 20 * s, 32 * s, 24 * s).fill(0xf0dcbc);
  g.poly([x - 21 * s, y - 19 * s, x, y - 37 * s, x + 21 * s, y - 19 * s]).fill(0xb9705a);
  g.rect(x + 7 * s, y - 38 * s, 5 * s, 12 * s).fill(0x9a5948);
  g.rect(x - 9 * s, y - 14 * s, 7 * s, 8 * s).rect(x + 3 * s, y - 14 * s, 7 * s, 8 * s).fill(0xffe39d);
}

export class Scenery {
  readonly back = new Container();
  readonly front = new Container();
  private layers: Layer[] = [];
  private clouds: { view: Graphics; speed: number; x: number }[] = [];
  private width = 1;

  /** Rebuilds everything for a new window size. `railY` is where the rails sit on screen. */
  resize(width: number, height: number, railY: number): void {
    for (const c of [...this.back.removeChildren(), ...this.front.removeChildren()]) c.destroy({ children: true });
    this.width = width;
    this.layers = [];
    this.clouds = [];
    const unit = railY / 432;
    const add = (parent: Container, speed: number, y: number, paint: (g: Graphics) => void) => {
      const view = repeating(paint, width);
      view.y = y;
      parent.addChild(view);
      this.layers.push({ view, speed });
    };

    const sky = new FillGradient({ type: 'linear', start: { x: 0, y: 0 }, end: { x: 0, y: 1 }, colorStops: SKY });
    this.back.addChild(new Graphics().rect(0, 0, width, railY).fill(sky));

    const sun = this.back.addChild(new Sprite(glow()));
    sun.anchor.set(0.5);
    sun.position.set(width * 0.24, railY * 0.45);
    sun.scale.set(unit * 3.4);
    sun.alpha = 0.8;
    this.back.addChild(new Graphics().circle(sun.x, sun.y, 34 * unit).fill(C.sun));

    const random = scatter(77);
    for (let i = 0; i < 7; i += 1) {
      const view = new Graphics();
      const s = (0.6 + random() * 0.9) * unit;
      view.roundRect(-70 * s, -14 * s, 140 * s, 22 * s, 11 * s).circle(-22 * s, -16 * s, 21 * s).circle(14 * s, -22 * s, 27 * s)
        .circle(42 * s, -10 * s, 15 * s).fill(C.cloud);
      view.y = (60 + random() * 120) * unit;
      this.back.addChild(view);
      this.clouds.push({ view, speed: 3 + random() * 5, x: random() * (width + 400) });
    }

    const mist = (y: number, h: number, alpha: number) => {
      const fade = new FillGradient({
        type: 'linear', start: { x: 0, y: 0 }, end: { x: 0, y: 1 },
        colorStops: [{ offset: 0, color: 'rgba(255,236,203,0)' }, { offset: 1, color: `rgba(255,236,203,${alpha})` }],
      });
      this.back.addChild(new Graphics().rect(0, y, width, h).fill(fade));
    };

    const peaks = wave([[3, 34, 0], [7, 18, 1], [13, 8, 2]]);
    add(this.back, 0.02, railY - 120 * unit, (g) => {
      ridge(g, (x) => (74 + peaks(x)) * unit, C.peaks, 200 * unit);
      ridge(g, (x) => (44 + peaks(x + 90) * 0.8) * unit, C.peaksLit, 200 * unit);
    });
    mist(railY - 190 * unit, 130 * unit, 0.75);

    const far = wave([[2, 22, 1], [5, 10, 0.4]]);
    add(this.back, 0.06, railY - 78 * unit, (g) => ridge(g, (x) => (26 + far(x)) * unit, C.farHills, 160 * unit));
    mist(railY - 140 * unit, 100 * unit, 0.55);

    const mid = wave([[3, 15, 2], [8, 5, 0]]);
    add(this.back, 0.14, railY - 48 * unit, (g) => {
      const r = scatter(9);
      const h = (x: number) => (16 + mid(x)) * unit;
      for (let i = 0; i < 46; i += 1) {
        const x = 40 + r() * (TILE - 80);
        const s = (0.4 + r() * 0.35) * unit;
        if (r() > 0.4) roundTree(g, x, -h(x) + 4, s, C.midTrees, C.midHills);
        else poplar(g, x, -h(x) + 4, s, C.midTrees, C.midHills);
      }
      for (const x of [520, 1430, 2300]) cottage(g, x, -h(x) + 3, 0.62 * unit);
      ridge(g, h, C.midHills, 120 * unit);
    });
    mist(railY - 90 * unit, 74 * unit, 0.4);

    const near = wave([[2, 9, 0.5], [5, 5, 2]]);
    add(this.back, 0.34, railY - 14 * unit, (g) => {
      const r = scatter(41);
      const h = (x: number) => (18 + near(x)) * unit;
      for (let i = 0; i < 24; i += 1) {
        const x = 80 + r() * (TILE - 160);
        const s = (0.75 + r() * 0.5) * unit;
        if (r() > 0.3) roundTree(g, x, -h(x) + 5, s, C.nearTrees, C.nearTreesLit);
        else poplar(g, x, -h(x) + 5, s, C.nearTrees, C.nearTreesLit);
      }
      ridge(g, h, C.nearHills, 80 * unit);
    });

    this.back.addChild(new Graphics().rect(0, railY - 6 * unit, width, height - railY + 8 * unit).fill(C.meadow));

    add(this.front, 1.25, railY + 44 * unit, (g) => {
      const r = scatter(5);
      ridge(g, wave([[4, 6, 0], [11, 3, 1]]), C.meadowDark, height);
      for (let i = 0; i < 130; i += 1) {
        const x = 10 + r() * (TILE - 20);
        const y = 6 + r() * 26 * unit;
        const s = (0.7 + r() * 0.7) * unit;
        if (r() > 0.55) {
          g.circle(x, y - 9 * s, 3.4 * s).fill(r() > 0.5 ? C.flowerA : C.flowerB);
          g.moveTo(x, y).lineTo(x, y - 7 * s).stroke({ width: 1.6, color: C.meadow });
        } else {
          g.moveTo(x - 5 * s, y).lineTo(x - 8 * s, y - 13 * s).moveTo(x, y).lineTo(x, y - 17 * s).moveTo(x + 5 * s, y).lineTo(x + 9 * s, y - 12 * s)
            .stroke({ width: 2.4 * s, color: C.meadow, cap: 'round' });
        }
      }
    });
  }

  /** `distance` is how far the train has rolled, in pixels. */
  update(distance: number, time: number): void {
    for (const { view, speed } of this.layers) view.x = -((distance * speed) % TILE);
    for (const c of this.clouds) c.view.x = ((((c.x - time * c.speed) % (this.width + 400)) + this.width + 400) % (this.width + 400)) - 200;
  }
}

/** Rails and ties in world units, so they scale with the train. */
export function createTrack(length: number): { view: Container; update: (roll: number) => void } {
  const TIE = 26;
  const view = new Container();
  view.addChild(new Graphics().rect(-length, 4, length * 2, 22).fill(C.ballast).rect(-length, 4, length * 2, 4).fill(C.ballastLit));
  const ties = view.addChild(new Graphics());
  for (let x = -length; x < length; x += TIE) ties.roundRect(x, 5, 15, 9, 2).fill(C.tie);
  view.addChild(new Graphics().rect(-length, 0, length * 2, 5).fill(C.rail).rect(-length, 0, length * 2, 1.6).fill(C.railLit));
  return { view, update: (roll) => { ties.x = -(roll % TIE); } };
}

function softCircle(stops: readonly (readonly [offset: number, color: string])[]): Texture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const c = canvas.getContext('2d');
  if (c) {
    const g = c.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    for (const [offset, color] of stops) g.addColorStop(offset, color);
    c.fillStyle = g;
    c.fillRect(0, 0, size, size);
  }
  return Texture.from(canvas);
}

let glowTexture: Texture | null = null;
let steamTexture: Texture | null = null;

/** A soft round light, drawn once and reused. */
export const glow = (): Texture => (glowTexture ??= softCircle([
  [0, 'rgba(255,244,214,1)'], [0.35, 'rgba(255,236,190,0.45)'], [1, 'rgba(255,230,180,0)'],
]));

/** A rounder, whiter puff with a soft edge. */
export const steam = (): Texture => (steamTexture ??= softCircle([
  [0, 'rgba(255,250,240,0.95)'], [0.55, 'rgba(255,247,234,0.75)'], [0.8, 'rgba(255,244,228,0.2)'], [1, 'rgba(255,244,228,0)'],
]));
