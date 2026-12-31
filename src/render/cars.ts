import { Container, Graphics } from 'pixi.js';
import type { CarKind } from '../content/cars';
import { TRAIN as T } from './palette';

/** Distance between car centers in world units. Every car has the same footprint. */
export const PITCH = 146;
export const CAR_WIDTH = 130;
export const CAR_HEIGHT = 104;

export interface CarView {
  readonly root: Container;
  /** The part above the wheels, which sways. */
  readonly body: Container;
  /** Advances idle motion. `roll` is the distance traveled, in world units. */
  animate(time: number, roll: number): void;
}

type Motion = (time: number) => void;

const FLOOR = -24;

const shape = (parent: Container): Graphics => parent.addChild(new Graphics());

/** A rounded wall with a soft light edge on top and shade at the bottom. */
function wall(g: Graphics, x: number, y: number, w: number, h: number, r: number, color: number): void {
  g.roundRect(x, y, w, h, r).fill(color);
  g.roundRect(x + 3, y + 3, w - 6, 5, 2.5).fill({ color: 0xffffff, alpha: 0.2 });
  g.roundRect(x, y + h - 12, w, 12, Math.min(r, 6)).fill({ color: T.ink, alpha: 0.13 });
}

function pane(g: Graphics, x: number, y: number, w: number, h: number, r = 4): void {
  g.roundRect(x - 2.5, y - 2.5, w + 5, h + 5, r + 2).fill({ color: T.ink, alpha: 0.5 });
  g.roundRect(x, y, w, h, r).fill(T.window);
  g.roundRect(x, y, w, h * 0.42, r).fill({ color: T.windowLit, alpha: 0.75 });
}

/** A small passenger who bobs in a window. */
function passenger(parent: Container, x: number, y: number, hair: number, phase: number): Motion {
  const g = shape(parent);
  g.circle(0, 0, 5).fill(0xe9b48e);
  g.arc(0, -0.8, 5.4, Math.PI, 0).fill(hair);
  g.roundRect(-6, 5, 12, 5, 3).fill(hair);
  g.position.set(x, y);
  return (t) => {
    g.y = y + Math.sin(t * 1.3 + phase) * 0.9;
    g.rotation = Math.sin(t * 0.7 + phase) * 0.09;
  };
}

function wheels(parent: Container, xs: readonly number[], radius: number): (roll: number) => void {
  const list = xs.map((x) => {
    const g = shape(parent);
    g.circle(0, 0, radius).fill(T.wheel);
    g.circle(0, 0, radius - 2.8).stroke({ width: 1.6, color: T.hub, alpha: 0.75 });
    for (let i = 0; i < 3; i += 1) {
      const a = (i * Math.PI) / 3;
      const r = radius - 3;
      g.moveTo(-Math.cos(a) * r, -Math.sin(a) * r).lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    g.stroke({ width: 1.6, color: T.hub, alpha: 0.6 });
    g.circle(0, 0, 2.8).fill(T.brassLit);
    g.position.set(x, -radius);
    return g;
  });
  return (roll) => {
    for (const g of list) g.rotation = roll / radius;
  };
}

function chassis(parent: Container, width: number): void {
  const g = shape(parent);
  g.roundRect(-width / 2, FLOOR, width, 9, 3).fill(T.chassis);
  g.roundRect(-width / 2 + 3, FLOOR + 1.5, width - 6, 2, 1).fill({ color: 0xffffff, alpha: 0.16 });
  g.roundRect(-width / 2 + 26, FLOOR + 8, width - 52, 6, 3).fill(T.ink);
}

// ---------- The ten cars. Each has its own roofline so it reads in silhouette. ----------

type Painter = (body: Container) => Motion[];

/** A teapot on wheels: domed lid, spout, and handle. */
const tea: Painter = (body) => {
  const back = shape(body);
  back.moveTo(50, -58).bezierCurveTo(66, -62, 58, -92, 72, -96).stroke({ width: 10, color: 0xb9553b, cap: 'round' });
  back.moveTo(-52, -82).bezierCurveTo(-78, -84, -76, -44, -52, -44).stroke({ width: 7, color: 0xb9553b, cap: 'round' });
  const g = shape(body);
  wall(g, -56, -86, 112, 62, 24, 0xd9714e);
  g.rect(-56, -46, 112, 6).fill(T.cream);
  g.moveTo(-42, -84).bezierCurveTo(-34, -108, 34, -108, 42, -84).closePath().fill(T.cream);
  g.moveTo(-34, -88).bezierCurveTo(-26, -102, 4, -103, 10, -102).stroke({ width: 2.5, color: 0xffffff, alpha: 0.7, cap: 'round' });
  g.circle(0, -107, 6.5).fill(T.brass);
  g.circle(-2, -109, 2).fill(T.brassLit);
  for (const x of [-38, -11, 16]) pane(g, x, -74, 22, 20, 10);
  return [passenger(body, -27, -62, 0x6b4337, 0), passenger(body, 27, -62, 0xf1e5da, 2)];
};

/** Two decks of bunks with curtains: the tallest flat box on the line. */
const sleeper: Painter = (body) => {
  const g = shape(body);
  wall(g, -61, -114, 122, 90, 13, 0x4d6793);
  g.roundRect(-65, -119, 130, 10, 5).fill(0x34486e);
  g.rect(-61, -70, 122, 4).fill(T.brass);
  for (const y of [-104, -61]) {
    for (const x of [-50, -14, 22]) {
      pane(g, x, y, 28, 27, 5);
      g.moveTo(x, y).lineTo(x + 11, y).bezierCurveTo(x + 9, y + 12, x + 5, y + 20, x, y + 25).closePath().fill(0xb88aa6);
      g.moveTo(x + 28, y).lineTo(x + 17, y).bezierCurveTo(x + 19, y + 12, x + 23, y + 20, x + 28, y + 25).closePath().fill(0xa87696);
    }
  }
  const zs = [0, 1, 2].map((i) => {
    const z = shape(body);
    z.moveTo(-3, -3).lineTo(3, -3).lineTo(-3, 3).lineTo(3, 3).stroke({ width: 2, color: 0xf4f0ff, cap: 'round', join: 'round' });
    return { z, i };
  });
  return [(t) => {
    for (const { z, i } of zs) {
      const p = (t * 0.22 + i / 3) % 1;
      z.position.set(34 + p * 18 + Math.sin(p * 7) * 3, -122 - p * 30);
      z.alpha = Math.sin(p * Math.PI) * 0.9;
      z.scale.set(0.7 + p * 0.8);
    }
  }];
};

/** A steep glass gable full of leaves. */
const greenhouse: Painter = (body) => {
  const g = shape(body);
  g.poly([-60, -76, 0, -116, 60, -76]).fill({ color: T.glass, alpha: 0.92 });
  g.rect(-60, -76, 120, 34).fill({ color: T.glass, alpha: 0.92 });
  const plants = [[-42, 0x4f8d55, 34], [-20, 0x6fa84f, 48], [4, 0x3f7f5a, 56], [26, 0x7bb35a, 44], [45, 0x4f8d55, 32]] as const;
  const leaves = plants.map(([x, color, height], i) => {
    const p = shape(body);
    p.moveTo(0, 0).lineTo(0, -height).stroke({ width: 3, color: 0x3f6b45 });
    for (let n = 0; n < 3; n += 1) {
      const y = -height + n * 12;
      p.ellipse(-7, y + 3, 9, 5).ellipse(7, y, 9, 5).fill(color);
    }
    if (i % 2 === 0) p.circle(5, -height + 9, 4).circle(-6, -height + 20, 3.6).fill(0xe2604a);
    else p.circle(0, -height - 3, 4.5).fill(0xf7d774);
    p.position.set(x, -44);
    return p;
  });
  const front = shape(body);
  front.poly([-60, -76, 0, -116, 60, -76]).stroke({ width: 5, color: 0xf6f1dd, join: 'round' });
  front.moveTo(-60, -76).lineTo(60, -76).moveTo(-30, -96).lineTo(-30, -44).moveTo(0, -114).lineTo(0, -44).moveTo(30, -96).lineTo(30, -44)
    .stroke({ width: 3, color: 0xf6f1dd });
  front.moveTo(-60, -78).lineTo(-60, -42).moveTo(60, -78).lineTo(60, -42).stroke({ width: 5, color: 0xf6f1dd });
  front.poly([-50, -76, -18, -98, -8, -98, -40, -76]).fill({ color: 0xffffff, alpha: 0.35 });
  wall(front, -63, -46, 126, 22, 6, 0x6d9d5e);
  return [(t) => leaves.forEach((p, i) => { p.rotation = Math.sin(t * 0.9 + i * 1.7) * 0.06; })];
};

/** A loaf for a roof, a striped awning, and a brick oven chimney. */
const bakery: Painter = (body) => {
  const g = shape(body);
  g.roundRect(34, -122, 16, 34, 3).fill(0xa65a44);
  g.roundRect(31, -126, 22, 7, 3).fill(0x84432f);
  for (const x of [-38, 0, 38]) g.ellipse(x, -88, 27, 19).fill(0xc98446);
  for (const x of [-38, 0, 38]) g.ellipse(x - 3, -94, 17, 8).fill(0xe5aa68);
  for (const x of [-46, -8, 30]) g.moveTo(x, -102).lineTo(x + 13, -92);
  g.stroke({ width: 3, color: 0xf8dcae, cap: 'round' });
  wall(g, -61, -86, 122, 62, 9, 0xf1d3a2);
  pane(g, -50, -58, 62, 26);
  pane(g, 26, -60, 24, 34, 5);
  for (let i = 0; i < 4; i += 1) g.ellipse(-41 + i * 15, -37, 7, 5).fill(i % 2 ? 0xc98446 : 0xdb9c55);
  for (let i = 0; i < 6; i += 1) {
    g.moveTo(-56 + i * 12.4, -76).lineTo(-56 + (i + 1) * 12.4, -76).lineTo(-56 + (i + 1) * 12.4, -62)
      .arc(-56 + (i + 0.5) * 12.4, -62, 6.2, 0, Math.PI).closePath().fill(i % 2 ? T.cream : 0xd9574a);
  }
  return [passenger(body, 38, -44, 0xfffaf0, 1)];
};

/** A low guard's van with a lookout tower, lantern, and pennant. */
const guard: Painter = (body) => {
  const flag = shape(body);
  flag.poly([0, 0, 22, 6, 0, 12]).fill(0xe8b54b);
  flag.position.set(1, -129);
  const g = shape(body);
  g.rect(-1.5, -130, 3, 24).fill(T.ink);
  g.roundRect(-22, -108, 44, 34, 5).fill(0x5c7d78);
  g.roundRect(-28, -112, 56, 8, 4).fill(0x35504f);
  pane(g, -13, -98, 26, 15);
  wall(g, -61, -74, 122, 50, 8, 0x5c7d78);
  g.roundRect(-65, -79, 130, 9, 4).fill(0x35504f);
  pane(g, -50, -62, 22, 20);
  pane(g, 28, -62, 22, 20);
  // Shield on the door
  g.moveTo(-14, -66).lineTo(14, -66).lineTo(14, -48).bezierCurveTo(13, -38, 5, -33, 0, -30).bezierCurveTo(-5, -33, -13, -38, -14, -48).closePath().fill(0xe8b54b);
  g.moveTo(0, -66).lineTo(14, -66).lineTo(14, -48).bezierCurveTo(13, -38, 5, -33, 0, -30).closePath().fill(0xc98f36);
  // A very good dog
  const dog = shape(body);
  dog.ellipse(0, 0, 7.5, 6.5).fill(0xc99a62);
  dog.ellipse(-7, 1, 3, 6).ellipse(7, 1, 3, 6).fill(0x7d5437);
  dog.circle(-2.6, -1, 1.1).circle(2.6, -1, 1.1).circle(0, 2.2, 1.7).fill(T.ink);
  dog.position.set(39, -49);
  return [(t) => {
    flag.scale.x = 0.9 + Math.sin(t * 5) * 0.14;
    dog.rotation = Math.sin(t * 1.1) > 0.75 ? 0.24 : 0;
  }];
};

/** A tall mansard roof with round dormers over walls of books. */
const library: Painter = (body) => {
  const g = shape(body);
  g.poly([-62, -80, -44, -114, 44, -114, 62, -80]).fill(0x5a3a52);
  g.roundRect(-48, -119, 96, 7, 3).fill(0x43293d);
  for (const x of [-26, 0, 26]) {
    g.circle(x, -96, 10.5).fill(0x43293d);
    g.circle(x, -96, 7.5).fill(T.window);
    g.moveTo(x - 7, -96).lineTo(x + 7, -96).moveTo(x, -103).lineTo(x, -89).stroke({ width: 1.6, color: 0x43293d });
  }
  wall(g, -61, -82, 122, 58, 6, 0x8f5560);
  g.roundRect(-54, -72, 108, 40, 4).fill(0x4e2f3d);
  const spines = [0xd9a657, 0x6e9a92, 0xe6cfa3, 0xb9553b, 0x7d8fb5, 0xa9b87a];
  for (let row = 0; row < 2; row += 1) {
    let x = -51;
    for (let i = 0; x < 48; i += 1) {
      const width = 4 + ((i * 7 + row * 3) % 4);
      const height = 12 + ((i * 5 + row * 7) % 5);
      if (x < -16 || x > 12) g.roundRect(x, -53 + row * 19 - height, width, height, 1).fill(spines[(i + row * 2) % 6] ?? T.cream);
      x += width + 1.2;
    }
    g.rect(-54, -53 + row * 19, 108, 2.5).fill(0x8a6048);
  }
  pane(g, -14, -72, 28, 40, 14);
  return [passenger(body, 0, -48, 0xb7aca4, 3)];
};

/** A bandstand with a great brass horn on the roof. */
const music: Painter = (body) => {
  const horn = body.addChild(new Container());
  const h = shape(horn);
  h.moveTo(-8, 0).bezierCurveTo(-10, -20, 0, -26, 8, -28).stroke({ width: 7, color: 0xc68a38, cap: 'round' });
  h.moveTo(4, -32).bezierCurveTo(20, -34, 32, -44, 38, -56).lineTo(54, -14).bezierCurveTo(40, -20, 24, -20, 6, -24).closePath().fill(T.brass);
  h.moveTo(8, -30).bezierCurveTo(22, -33, 31, -42, 37, -51).stroke({ width: 2.5, color: T.brassLit, cap: 'round' });
  h.ellipse(46, -35, 8, 22).fill(0x9c6426);
  h.ellipse(47, -35, 5, 17).fill(0x6e4420);
  horn.position.set(-16, -86);
  const g = shape(body);
  wall(g, -61, -82, 122, 58, 18, 0xc2566c);
  g.roundRect(-65, -88, 130, 10, 5).fill(0x8d3550);
  pane(g, -48, -70, 96, 34, 8);
  for (let i = 0; i < 9; i += 1) g.circle(-52 + i * 13, -75, 1.9).fill(T.brassLit);
  g.roundRect(-34, -56, 34, 20, 3).fill(T.ink);
  g.rect(-34, -46, 34, 5).fill(T.cream);
  for (let i = 0; i < 6; i += 1) g.rect(-30 + i * 5.4, -46, 2, 3).fill(T.ink);
  const notes = [0, 1, 2].map((i) => {
    const n = shape(body);
    n.ellipse(0, 0, 4, 3).fill(0x8d3550);
    n.moveTo(3.4, 0).lineTo(3.4, -13).lineTo(9, -10).stroke({ width: 1.8, color: 0x8d3550, cap: 'round' });
    return { n, i };
  });
  return [passenger(body, -17, -61, 0x3f2f3a, 0), passenger(body, 28, -52, 0xd18b4a, 2), (t) => {
    horn.rotation = Math.sin(t * 2.2) * 0.03;
    for (const { n, i } of notes) {
      const p = (t * 0.3 + i / 3) % 1;
      n.position.set(38 + p * 26, -124 - p * 26 + Math.sin(p * 9) * 4);
      n.alpha = Math.sin(p * Math.PI);
    }
  }];
};

/** A saw-tooth factory roof with a turning gear. */
const workshop: Painter = (body) => {
  const g = shape(body);
  for (const x of [-61, -20.4, 20.2]) {
    g.poly([x, -80, x, -110, x + 40.6, -80]).fill(0x57626e);
    g.poly([x + 3.5, -84, x + 3.5, -102, x + 14, -94.5, x + 14, -84]).fill(T.window);
  }
  wall(g, -61, -82, 122, 58, 5, 0xe0a03e);
  for (let i = 0; i < 7; i += 1) g.poly([-61 + i * 18, -30, -52 + i * 18, -30, -58 + i * 18, -24, -61 + Math.max(0, i * 18 - 6), -24]).fill({ color: T.ink, alpha: 0.5 });
  g.roundRect(-50, -72, 44, 34, 4).fill(0x7c4f2c);
  g.moveTo(-28, -72).lineTo(-28, -38).stroke({ width: 2, color: 0x5e3a20 });
  g.circle(-33, -54, 2).circle(-23, -54, 2).fill(T.brassLit);
  const gear = shape(body);
  for (let i = 0; i < 8; i += 1) {
    const a = (i * Math.PI) / 4;
    gear.circle(Math.cos(a) * 17, Math.sin(a) * 17, 4.6).fill(0x47525e);
  }
  gear.circle(0, 0, 16.5).fill(0x47525e);
  gear.circle(0, 0, 11).stroke({ width: 2.5, color: 0x8d99a5 });
  gear.circle(0, 0, 5).fill(T.brass);
  gear.position.set(26, -55);
  return [(t) => { gear.rotation = t * 0.8; }];
};

/** A long glass capsule with fish drifting inside. */
const aquarium: Painter = (body) => {
  const g = shape(body);
  g.roundRect(-64, -108, 128, 74, 37).fill(0x2f7f97);
  g.roundRect(-60, -104, 120, 66, 33).fill(0x52b3be);
  g.roundRect(-60, -104, 120, 26, 13).fill({ color: 0x9fe0da, alpha: 0.55 });
  for (const [x, h, c] of [[-38, 26, 0x3e8f6b], [-31, 18, 0x57a873], [30, 30, 0x3e8f6b], [38, 20, 0x57a873]] as const) {
    g.moveTo(x, -42).bezierCurveTo(x - 7, -42 - h * 0.4, x + 7, -42 - h * 0.7, x, -42 - h).stroke({ width: 4, color: c, cap: 'round' });
  }
  const fish = ([[0xf28a4b, 1, 0], [0xf7d25e, 0.75, 2.1], [0xf6f0e2, 0.62, 4.2]] as const).map(([color, scale, phase]) => {
    const f = shape(body);
    f.poly([-9, 0, -17, -7, -17, 7]).fill(color);
    f.ellipse(0, 0, 11, 7).fill(color);
    f.ellipse(1, -2.5, 6, 2.2).fill({ color: 0xffffff, alpha: 0.4 });
    f.circle(6, -1, 1.5).fill(T.ink);
    return { f, scale, phase };
  });
  const front = shape(body);
  front.moveTo(-42, -96).bezierCurveTo(-34, -101, -10, -101, 14, -101).stroke({ width: 4, color: 0xffffff, alpha: 0.65, cap: 'round' });
  front.roundRect(-52, -112, 12, 78, 4).roundRect(40, -112, 12, 78, 4).fill(T.brass);
  front.roundRect(-50, -110, 3, 74, 1.5).roundRect(42, -110, 3, 74, 1.5).fill(T.brassLit);
  wall(front, -62, -44, 124, 20, 6, 0x2b5f7d);
  return [(t) => {
    for (const { f, scale, phase } of fish) {
      const a = t * 0.45 + phase;
      f.position.set(Math.sin(a) * 27, -70 + Math.sin(a * 1.7 + phase) * 13);
      // Turning around squeezes the fish as if seen from the front.
      const facing = Math.cos(a);
      f.scale.set(Math.sign(facing || 1) * Math.max(0.25, Math.min(1, Math.abs(facing) * 3)) * scale, scale);
    }
  }];
};

/** A great dome, open a crack, with a telescope looking out. */
const observatory: Painter = (body) => {
  const scope = shape(body);
  scope.roundRect(0, -7, 54, 14, 3).fill(T.brass);
  scope.roundRect(0, -5, 54, 3.5, 1.5).fill(T.brassLit);
  scope.roundRect(49, -10, 10, 20, 3).fill(0x9c6426);
  scope.position.set(8, -92);
  const g = shape(body);
  g.arc(0, -78, 46, Math.PI, 0).closePath().fill(0xe7e1ef);
  g.moveTo(-36, -84).bezierCurveTo(-34, -104, -22, -114, -10, -117).stroke({ width: 4, color: 0xffffff, alpha: 0.85, cap: 'round' });
  g.moveTo(4, -124).lineTo(17, -121).lineTo(27, -78).lineTo(8, -78).closePath().fill(0x352d58);
  g.moveTo(-46, -80).lineTo(46, -80).stroke({ width: 5, color: 0xa79cc0 });
  wall(g, -61, -78, 122, 54, 8, 0x564a86);
  const stars = [[-48, -66, 2.2], [-36, -46, 1.5], [-24, -62, 1.8], [18, -48, 1.6], [32, -64, 2.2], [47, -50, 1.7], [-52, -36, 1.4], [6, -36, 1.4]] as const;
  g.moveTo(-48, -66).lineTo(-24, -62).lineTo(-36, -46).moveTo(18, -48).lineTo(32, -64).lineTo(47, -50).stroke({ width: 1, color: 0xf7e7b2, alpha: 0.5 });
  const twinkle = stars.map(([x, y, r]) => {
    const s = shape(body);
    s.circle(0, 0, r).fill(0xfff0bd);
    s.position.set(x, y);
    return s;
  });
  g.circle(0, -55, 12.5).fill(0x352d58);
  g.circle(0, -55, 9.5).fill(T.window);
  return [passenger(body, 0, -54, 0x4c3c63, 1), (t) => {
    scope.rotation = -0.72 + Math.sin(t * 0.25) * 0.12;
    twinkle.forEach((s, i) => { s.alpha = 0.65 + Math.sin(t * 1.8 + i * 2.3) * 0.35; });
  }];
};

const PAINTERS: Record<CarKind, Painter> = {
  tea, sleeper, greenhouse, bakery, guard, library, music, workshop, aquarium, observatory,
};

/** Where steam rises from, for the cars that make some. */
export const CHIMNEY: Partial<Record<CarKind, { x: number; y: number }>> = {
  tea: { x: 73, y: -100 },
  bakery: { x: 42, y: -130 },
};

export function createCar(kind: CarKind, phase = 0): CarView {
  const root = new Container();
  const coupler = shape(root);
  coupler.roundRect(-PITCH / 2 - 4, -19, PITCH + 8, 4, 2).fill(T.ink);
  const body = root.addChild(new Container());
  chassis(body, CAR_WIDTH);
  const motions = PAINTERS[kind](body);
  const spin = wheels(root, [-44, -22, 22, 44], 10);
  const animate = (time: number, roll: number) => {
    spin(roll);
    for (const m of motions) m(time + phase);
  };
  animate(0, 0);
  return { root, body, animate };
}

export const ENGINE_WIDTH = 176;

/** Faces right. Its center is the world origin. */
export function createEngine(): CarView & { readonly stack: { x: number; y: number } } {
  const root = new Container();
  const body = root.addChild(new Container());
  const g = shape(body);
  g.poly([62, -30, 92, -6, 60, -6]).fill(0x6e2431);
  g.moveTo(68, -26).lineTo(68, -8).moveTo(75, -21).lineTo(75, -8).moveTo(82, -15).lineTo(82, -8).stroke({ width: 2, color: T.brass });
  g.roundRect(-82, FLOOR - 4, 154, 13, 4).fill(T.chassis);
  // Boiler
  wall(g, -30, -78, 100, 50, 22, 0x9c3543);
  g.rect(-6, -78, 6, 50).rect(28, -78, 6, 50).fill(T.brass);
  g.circle(68, -53, 21).fill(0x57222f);
  g.circle(68, -53, 15).fill(0x74303d);
  g.circle(68, -53, 4).fill(T.brass);
  // Lamp
  g.circle(74, -82, 9).fill(T.brass);
  g.circle(77, -82, 6).fill(T.windowLit);
  // Chimney, dome, whistle
  g.poly([42, -76, 38, -108, 60, -108, 56, -76]).fill(0x57222f);
  g.roundRect(34, -115, 30, 9, 4).fill(T.brass);
  g.roundRect(8, -92, 20, 18, 9).fill(T.brass);
  g.roundRect(11, -90, 5, 9, 2.5).fill(T.brassLit);
  // Cab
  wall(g, -82, -106, 58, 80, 8, 0x7d2a38);
  g.roundRect(-90, -114, 74, 12, 6).fill(0x4a1c2a);
  pane(g, -71, -94, 36, 28, 6);
  g.roundRect(-74, -50, 42, 14, 3).fill({ color: T.brass, alpha: 0.9 });
  const driver = passenger(body, -53, -78, 0x3f5a78, 0);
  const spin = wheels(root, [-62, -18, 26], 19);
  const small = wheels(root, [62], 11);
  const rod = shape(root);
  rod.roundRect(-62, -2.5, 88, 5, 2.5).fill(0xd8cdd2);
  const animate = (time: number, roll: number) => {
    spin(roll);
    small(roll);
    driver(time);
    rod.position.set(Math.cos(roll / 19) * 9, -19 + Math.sin(roll / 19) * 9);
  };
  animate(0, 0);
  return { root, body, animate, stack: { x: 49, y: -118 } };
}

/** The open flatbed that shows where the next car can go. */
export function createEmptySlot(): Container {
  const root = new Container();
  const g = shape(root);
  g.roundRect(-PITCH / 2 - 4, -19, PITCH + 8, 4, 2).fill({ color: T.ink, alpha: 0.7 });
  g.roundRect(-CAR_WIDTH / 2, FLOOR, CAR_WIDTH, 9, 3).fill(0x8b6b52);
  g.roundRect(-CAR_WIDTH / 2 + 3, FLOOR + 1.5, CAR_WIDTH - 6, 2, 1).fill({ color: 0xffffff, alpha: 0.3 });
  g.roundRect(-56, -92, 112, 62, 14).fill({ color: 0xfff4d8, alpha: 0.2 });
  const dash = 9;
  for (let x = -46; x < 46; x += dash * 2) g.moveTo(x, -92).lineTo(x + dash, -92).moveTo(x, -30).lineTo(x + dash, -30);
  for (let y = -82; y < -38; y += dash * 2) g.moveTo(-56, y).lineTo(-56, y + dash).moveTo(56, y).lineTo(56, y + dash);
  g.stroke({ width: 3, color: 0xfff4d8, alpha: 0.95, cap: 'round' });
  g.moveTo(-9, -61).lineTo(9, -61).moveTo(0, -70).lineTo(0, -52).stroke({ width: 4, color: 0xfff4d8, cap: 'round' });
  wheels(root, [-44, -22, 22, 44], 10);
  return root;
}
