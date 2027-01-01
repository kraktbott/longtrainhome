import { Container, Graphics, Sprite } from 'pixi.js';
import type { EncounterKind } from '../content/routes';
import { dab, glow, picture, seeded, steam, stroke } from './paint';
import { blend } from './palette';

/** Seconds on screen. They arrive, linger, then leave happy or with a little something. */
const ENTER = 2.5;
const LEAVING = 6;

interface Visitor {
  readonly view: Container;
  /** World x of the car it came for. */
  readonly home: () => number;
  readonly animate: (time: number, leaving: number) => void;
}

/** A small striped balloon with a basket. */
function balloon(color: number, home: () => number, robbed: () => boolean, n: number): Visitor {
  const view = new Container();
  const halo = view.addChild(new Sprite(glow()));
  halo.anchor.set(0.5);
  halo.scale.set(0.9);
  halo.alpha = 0.35;
  const g = view.addChild(new Graphics());
  g.moveTo(0, 14).bezierCurveTo(-30, -6, -26, -44, 0, -44).bezierCurveTo(26, -44, 30, -6, 0, 14).fill(blend(0xfff3e2, color, color));
  g.moveTo(0, 14).bezierCurveTo(-12, -6, -11, -44, 0, -44).bezierCurveTo(11, -44, 12, -6, 0, 14).fill({ color: 0xffffff, alpha: 0.32 });
  g.moveTo(-5, 10).lineTo(-6, 24).moveTo(5, 10).lineTo(6, 24).stroke({ width: 1, color: 0x4a4770 });
  g.roundRect(-9, 24, 18, 11, 3).fill(blend(0xc89468, 0x8d5f45));
  g.circle(0, 20, 4).fill(0x4a4770);
  g.moveTo(-5, 18).lineTo(5, 18).stroke({ width: 2, color: 0xe2705f });
  const crate = view.addChild(new Graphics().roundRect(-7, 44, 14, 12, 2).fill(blend(0xe3b981, 0xa9764a)).moveTo(0, 35).lineTo(0, 44).stroke({ width: 1, color: 0x4a4770 }));
  crate.visible = false;
  return {
    view, home,
    animate: (t, leaving) => {
      crate.visible = leaving > 0 && robbed();
      view.rotation = Math.sin(t * 1.1 + n) * 0.08;
      view.x += Math.sin(t * 0.8 + n * 2) * 10 + (n - 0.5) * 24;
      view.y += Math.sin(t * 1.4 + n * 1.7) * 6;
    },
  };
}

/** A grumpy little cloud that rains on whoever it finds. */
function storm(home: () => number, n: number): Visitor {
  const view = new Container();
  const cloud = view.addChild(new Sprite(picture(150, 80, (c) => {
    const r = seeded(300 + n);
    for (let i = 0; i < 80; i += 1) {
      const a = r() * 2 - 1;
      const down = r();
      stroke(c, r, 75 + a * 46, 22 + down * 32 + a * a * 8, 30 + r() * 26, 13, (r() - 0.5) * 0.3, down < 0.4 ? 0xcfd2ec : 0x777cad, 0.3);
    }
    dab(c, 60, 44, 4, 5, 0x35395f, 0.9);
    dab(c, 88, 44, 4, 5, 0x35395f, 0.9);
    stroke(c, r, 59, 36, 12, 2.5, 0.35, 0x35395f, 0.9);
    stroke(c, r, 89, 36, 12, 2.5, -0.35, 0x35395f, 0.9);
  }, 2)));
  cloud.anchor.set(0.5);
  cloud.scale.set(0.5);
  const rain = view.addChild(new Graphics());
  return {
    view, home,
    animate: (t, leaving) => {
      rain.clear();
      view.y += Math.sin(t * 1.2 + n) * 4;
      cloud.tint = leaving > 0 ? 0xfff2e0 : 0xffffff;
      if (leaving > 0) return;
      for (let i = 0; i < 11; i += 1) {
        const fall = (t * 0.9 + i * 0.37) % 1;
        rain.moveTo(-42 + i * 8.4, 20 + fall * 70).lineTo(-44 + i * 8.4, 29 + fall * 70);
      }
      rain.stroke({ width: 1.6, color: 0xdfe8ff, alpha: 0.65, cap: 'round' });
    },
  };
}

/** One pale moth, drawn to a pretty car like a lamp. */
function moth(home: () => number, n: number): Visitor {
  const view = new Container();
  const halo = view.addChild(new Sprite(glow()));
  halo.anchor.set(0.5);
  halo.scale.set(0.34);
  halo.alpha = 0.8;
  const wing = (side: 1 | -1) => view.addChild(new Graphics()
    .moveTo(0, 0).quadraticCurveTo(side * 4, -11, side * 12, -8).quadraticCurveTo(side * 12, 0, 0, 2).fill({ color: n % 3 ? 0xfff6e4 : 0xe5d7ff })
    .moveTo(0, 1).quadraticCurveTo(side * 9, 2, side * 7, 8).quadraticCurveTo(side * 2, 8, 0, 3).fill({ color: 0xffe3b8 }));
  const wings = [wing(1), wing(-1)];
  const r = seeded(40_017 + n * 91_193);
  r();
  const wide = 26 + r() * 70;
  const high = 12 + r() * 40;
  const pace = 0.5 + r() * 0.6;
  const start = r() * 6;
  return {
    view, home,
    animate: (t) => {
      const flap = 0.35 + 0.65 * Math.abs(Math.sin(t * 9 + n));
      for (const w of wings) w.scale.x = flap;
      view.x += Math.cos(t * pace + start) * wide;
      view.y += 42 + Math.sin(t * pace * 1.6 + start) * high;
      view.rotation = Math.sin(t * pace + start) * 0.4;
    },
  };
}

/** An encounter playing out along the train. */
export class Visit {
  readonly view = new Container();
  private readonly visitors: Visitor[];
  private age = 0;
  /** Null until it is decided. */
  private won: boolean | null = null;
  private sinceSettled = 0;

  constructor(kind: EncounterKind, homes: readonly (() => number)[]) {
    const at = (i: number) => homes[i % Math.max(1, homes.length)] ?? (() => 0);
    switch (kind) {
      case 'bandits':
        this.visitors = [0xf09c86, 0x8fa3e0, 0xf2c377, 0x9fcdb4].map((color, i) => balloon(color, at(i), () => this.won === false, Math.floor(i / 2)));
        break;
      case 'storm':
        this.visitors = Array.from({ length: Math.min(4, Math.max(1, Math.ceil(homes.length / 2))) }, (_, i) => storm(at(Math.floor((i + 0.5) * homes.length / Math.min(4, Math.max(1, Math.ceil(homes.length / 2))))), i));
        break;
      case 'moths':
        this.visitors = Array.from({ length: 16 }, (_, i) => moth(at(0), i));
        break;
    }
    for (const v of this.visitors) this.view.addChild(v.view);
  }

  settle(won: boolean): void {
    this.won = won;
  }

  /** Returns false once everyone has gone. */
  update(dt: number, still: boolean): boolean {
    this.age += dt;
    const enter = 1 - Math.min(1, this.age / ENTER);
    if (this.won !== null) this.sinceSettled += dt;
    const leaving = Math.min(1, this.sinceSettled / LEAVING);
    const away = still ? 0 : enter * enter * 260 + leaving * leaving * 380;
    this.visitors.forEach((v, i) => {
      v.view.position.set(v.home() + (still ? 0 : (enter * enter * 220 - leaving * leaving * (this.won ? 260 : 120)) * (i % 2 ? 1 : 0.6)), -178 - away);
      v.animate(still ? i : this.age, leaving);
      v.view.alpha = Math.min(1, this.age / 1.2) * Math.min(1, (1 - leaving) * 2);
    });
    return leaving < 1;
  }
}

/** A puff of light over a guard as it stands its ground. */
export function shield(): Sprite {
  const s = new Sprite(steam());
  s.anchor.set(0.5);
  s.tint = 0xffe8ba;
  s.blendMode = 'add';
  return s;
}
