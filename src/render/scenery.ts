import { Container, FillGradient, Graphics, Sprite, Texture } from 'pixi.js';
import { blend, SCENE as C, SKY } from './palette';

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

/** A slim tree, plain enough to read as part of the ridge. */
const tree = (g: Graphics, x: number, y: number, s: number, color: number): void => {
  g.ellipse(x, y - 22 * s, 7.500 * s, 26 * s).fill(color);
};

export class Scenery {
  readonly back = new Container();
  readonly front = new Container();
  private layers: Layer[] = [];
  private clouds: { view: Sprite; speed: number; x: number }[] = [];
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

    const halo = this.back.addChild(new Sprite(glow()));
    halo.anchor.set(0.5);
    halo.position.set(width * 0.3, railY * 0.5);
    halo.scale.set(unit * 5);
    halo.alpha = 0.75;
    this.back.addChild(new Graphics().circle(halo.x, halo.y, 40 * unit).fill({ color: C.sun, alpha: 0.95 }));

    // Long thin clouds: the same soft puff, stretched.
    const random = scatter(77);
    for (let i = 0; i < 8; i += 1) {
      const view = this.back.addChild(new Sprite(steam()));
      view.anchor.set(0.5);
      view.scale.set((2.600 + random() * 3.400) * unit, (0.1 + random() * 0.14) * unit);
      view.alpha = 0.3 + random() * 0.35;
      view.y = (50 + random() * 150) * unit;
      this.clouds.push({ view, speed: 2 + random() * 4, x: random() * (width + 900) });
    }

    const mist = (y: number, h: number, alpha: number) => {
      const fade = new FillGradient({
        type: 'linear', start: { x: 0, y: 0 }, end: { x: 0, y: 1 },
        colorStops: [{ offset: 0, color: 'rgba(250,238,226,0)' }, { offset: 1, color: `rgba(250,238,226,${alpha})` }],
      });
      this.back.addChild(new Graphics().rect(0, y, width, h).fill(fade));
    };

    const [first, second, third, fourth] = C.ridges;
    const peaks = wave([[2, 30, 0], [5, 16, 1], [9, 5, 2]]);
    add(this.back, 0.015, railY - 126 * unit, (g) => ridge(g, (x) => (62 + peaks(x)) * unit, first, 200 * unit));
    mist(railY - 200 * unit, 120 * unit, 0.7);
    const hills = wave([[3, 24, 2], [7, 8, 0.4]]);
    add(this.back, 0.045, railY - 88 * unit, (g) => ridge(g, (x) => (44 + hills(x)) * unit, second, 180 * unit));
    mist(railY - 150 * unit, 100 * unit, 0.65);

    const mid = wave([[2, 14, 1], [5, 7, 0]]);
    add(this.back, 0.11, railY - 52 * unit, (g) => {
      const r = scatter(9);
      const h = (x: number) => (24 + mid(x)) * unit;
      // Trees stand in loose groups with open ground between them.
      for (let i = 0; i < 9; i += 1) {
        const start = 80 + r() * (TILE - 300);
        for (let n = 0; n < 5; n += 1) {
          const x = start + n * (13 + r() * 12) * unit;
          tree(g, x, h(x) * -1 + 6 * unit, (0.4 + r() * 0.4) * unit, C.trees);
        }
      }
      ridge(g, h, third, 140 * unit);
    });
    mist(railY - 100 * unit, 80 * unit, 0.5);

    const near = wave([[2, 8, 0.5], [3, 5, 2]]);
    add(this.back, 0.3, railY - 14 * unit, (g) => {
      const r = scatter(41);
      const h = (x: number) => (18 + near(x)) * unit;
      for (let i = 0; i < 6; i += 1) {
        const start = 120 + r() * (TILE - 400);
        for (let n = 0; n < 4; n += 1) {
          const x = start + n * (24 + r() * 22) * unit;
          tree(g, x, h(x) * -1 + 8 * unit, (0.95 + r() * 0.65) * unit, C.nearTrees);
        }
      }
      ridge(g, h, fourth, 80 * unit);
    });
    mist(railY - 46 * unit, 46 * unit, 0.3);

    const ground = 64 * unit;
    this.back.addChild(new Graphics().rect(0, railY - 6 * unit, width, ground).fill(blend(C.meadowTop, C.meadowBottom)));

    // Still water along the line, holding a pale copy of the sky.
    const shore = railY + 46 * unit;
    this.front.addChild(new Graphics().rect(0, shore, width, height - shore).fill(blend(...C.water)));
    const shine = this.front.addChild(new Sprite(steam()));
    shine.anchor.set(0.5);
    shine.position.set(halo.x, shore + (height - shore) * 0.45);
    shine.scale.set(unit * 1.5, ((height - shore) / 128) * 1.1);
    shine.alpha = 0.35;
    add(this.front, 1.1, shore, (g) => {
      const r = scatter(23);
      const depth = height - shore;
      for (let i = 0; i < 70; i += 1) {
        const near = r();
        const x = r() * (TILE - 420);
        g.roundRect(x, 10 * unit + near * near * depth, (40 + near * 260) * unit, (1 + near * 1.6) * unit, unit)
          .fill({ color: 0xffffff, alpha: 0.07 + r() * 0.13 });
      }
    });
    add(this.front, 1.02, shore - 3 * unit, (g) => {
      const r = scatter(5);
      for (let i = 0; i < 26; i += 1) {
        const start = r() * (TILE - 160);
        for (let n = 0; n < 7; n += 1) {
          const x = start + n * (3 + r() * 6) * unit;
          const s = (0.5 + r() * 0.9) * unit;
          g.moveTo(x, 2 * unit).quadraticCurveTo(x, -8 * s, x + (r() * 12 - 5) * s, -20 * s);
        }
      }
      g.stroke({ width: 1.3 * unit, color: C.reeds, cap: 'round' });
      ridge(g, wave([[5, 1.200 * unit, 0], [11, 0.8 * unit, 1]]), C.bank, 7 * unit);
    });
  }

  /** `distance` is how far the train has rolled, in pixels. */
  update(distance: number, time: number): void {
    for (const { view, speed } of this.layers) view.x = -((distance * speed) % TILE);
    for (const c of this.clouds) c.view.x = ((((c.x - time * c.speed) % (this.width + 900)) + this.width + 900) % (this.width + 900)) - 450;
  }
}

/** A smooth raised guideway with fine joints, in world units so it scales with the train. */
export function createTrack(length: number): { view: Container; update: (roll: number) => void } {
  const JOINT = 73;
  const view = new Container();
  view.addChild(new Graphics().rect(-length, 3, length * 2, 15).fill(blend(C.bedTop, C.bedBottom)));
  view.addChild(new Graphics().rect(-length, 18, length * 2, 9).fill({ color: C.shade, alpha: 0.35 }));
  const joints = view.addChild(new Graphics());
  for (let x = -length; x < length; x += JOINT) joints.rect(x, 4, 1.4, 14);
  joints.fill({ color: C.joint, alpha: 0.8 });
  view.addChild(new Graphics().rect(-length, 0, length * 2, 4).fill(C.rail).rect(-length, 0, length * 2, 1).fill({ color: C.railLit, alpha: 0.7 }));
  return { view, update: (roll) => { joints.x = -(roll % JOINT); } };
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
