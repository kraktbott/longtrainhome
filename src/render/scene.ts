import { Application, Container, Graphics, Matrix, RenderTexture, Sprite, TilingSprite } from 'pixi.js';
import { CARS, type CarKind } from '../content/cars';
import type { PassengerId } from '../content/finds';
import type { SceneryId } from '../content/routes';
import type { Link } from '../core/economy';
import type { EncounterReport } from '../core/encounter';
import type { Car } from '../core/game';
import {
  CAR_WIDTH, CHIMNEY, createCar, createEmptySlot, createEngine, ENGINE_WIDTH, PITCH, type CarView,
} from './cars';
import { lightAt, type Light } from './daylight';
import { LINK } from './palette';
import { fadeUp, glow, grain, paintAt, steam } from './paint';
import { createTrack, Scenery } from './scenery';
import { shield, Visit } from './visitors';

export interface TrainView {
  /** Front to back, including a car being tried out by a drag. */
  readonly cars: readonly Car[];
  readonly links: readonly Link[];
  readonly slots: number;
  /** The car held by the pointer, which may not be in `cars`. */
  readonly held: Car | null;
  readonly travelling: boolean;
  /** Where the trip goes, or null on the Slow Line. */
  readonly place: SceneryId | null;
  readonly moonlight: boolean;
  /** Passengers aboard, who ride in the engine. */
  readonly riders: readonly PassengerId[];
}

interface Node {
  readonly view: CarView;
  /** Changes when the car has to be drawn again. */
  readonly dress: string;
  readonly phase: number;
  x: number;
  y: number;
  alpha: number;
  leaving: boolean;
}

interface Puff {
  readonly sprite: Sprite;
  age: number;
  life: number;
  vx: number;
  vy: number;
  size: number;
  spark: boolean;
}

const ENGINE_FRONT = 100;
/** Space kept clear on the right for the car panel, so it never covers the train. */
const RIGHT_SPACE = 344;
const LEFT_SPACE = 28;
/** Windows this small use the phone layout. The same numbers are in styles.css. */
const NARROW = 640;
const SHORT = 500;
/** Up to here the train also moves up when a panel opens. */
const COMPACT = 1023;

/** World x of a slot's center. The engine is at 0 and the train stretches to the left. */
export const slotX = (index: number): number => -(ENGINE_WIDTH / 2 + 8 + PITCH / 2 + index * PITCH);

export class Scene {
  reducedMotion = false;
  /** True while the car panel covers the right side. */
  panelOpen = false;
  /** Leaves out the reflection and the finest detail, for computers that struggle. */
  private plain = false;
  private readonly app = new Application();
  private readonly scenery: Scenery;
  /** Never moves, so the train inside it can be drawn a second time for the reflection. */
  private readonly worldHolder = new Container();
  private readonly world = this.worldHolder.addChild(new Container());
  private reflection: { texture: RenderTexture; view: Sprite; fade: Container } | null = null;
  private readonly paper = new TilingSprite({ texture: grain(), width: 1, height: 1 });
  private readonly slotLayer = new Container();
  private readonly carLayer = new Container();
  private readonly linkLayer = new Container();
  private readonly puffLayer = new Container();
  private readonly heldLayer = new Container();
  private engine = createEngine();
  private engineDress = '';
  private light: Light = lightAt(0);
  /** How far the view is raised to make room for the route cards, in pixels. */
  private lift = 0;
  private cameraBefore: 'auto' | 'free' | 'all' | null = null;
  raised = false;
  /** True while something covers the bottom of the window, which on a phone is where the train would be. */
  sheetOpen = false;
  /** Development only: seconds added to the clock in the sky. */
  clock = 0;
  private visit: { actors: Visit; shields: { sprite: Sprite; id: number }[] } | null = null;
  private readonly visitLayer = new Container();
  private readonly track = createTrack(6000);
  private readonly nodes = new Map<number, Node>();
  private readonly emptySlots: Container[] = [];
  private linkViews: { view: Container; a: number; b: number; age: number; key: string }[] = [];
  private puffs: Puff[] = [];
  private view: TrainView = { cars: [], links: [], slots: 0, held: null, travelling: false, place: null, moonlight: false, riders: [] };
  private readonly frameCallbacks: ((dt: number) => void)[] = [];
  private time = 0;
  private roll = 0;
  private distance = 0;
  private speed = 90;
  private puffTimer = 0;
  private width = 1;
  private height = 1;
  private railY = 1;
  private pointer = { x: 0, y: 0 };
  /** Pixels between the camera's anchor and the right edge of the window. */
  private right = RIGHT_SPACE;
  /** x is the world position shown at the right edge of the clear area. */
  private readonly camera = { x: ENGINE_FRONT, zoom: 1, goalX: ENGINE_FRONT, goalZoom: 1, mode: 'auto' as 'auto' | 'all' | 'free' };

  constructor(private readonly lowQuality: boolean) {
    paintAt(lowQuality ? 0.4 : 1);
    this.scenery = new Scenery(lowQuality);
  }

  async start(parent: HTMLElement): Promise<void> {
    const { lowQuality } = this;
    await this.app.init({
      resizeTo: window, antialias: !lowQuality, autoDensity: true,
      resolution: lowQuality ? 0.5 : Math.min(window.devicePixelRatio || 1, 2), background: 0xc4c6de, preference: 'webgl',
    });
    if (lowQuality) this.app.ticker.maxFPS = 30;
    this.app.canvas.setAttribute('aria-hidden', 'true');
    parent.append(this.app.canvas);
    this.world.addChild(this.track.view, this.slotLayer, this.puffLayer, this.engine.root, this.carLayer, this.linkLayer, this.visitLayer, this.heldLayer);
    this.app.stage.addChild(this.scenery.back, this.worldHolder, this.scenery.front, this.paper);
    this.app.renderer.on('resize', () => this.layout());
    this.layout();
    this.app.ticker.add((ticker) => this.frame(Math.min(ticker.elapsedMS / 1000, 0.1), ticker.elapsedMS / 1000));
  }

  setPlain(on: boolean): void {
    if (this.lowQuality || on === this.plain) return;
    this.plain = on;
    const { width, height } = this.app.screen;
    this.app.renderer.resize(width, height, Math.min(window.devicePixelRatio || 1, on ? 1.25 : 2));
    this.layout();
  }

  onFrame(callback: (dt: number) => void): void {
    this.frameCallbacks.push(callback);
  }

  /** Small pictures of each car for the shop. */
  async pictures(): Promise<Record<CarKind, string>> {
    const entries = await Promise.all(CARS.map(async ({ kind }) => {
      const car = createCar(kind, 1.2);
      car.animate(0.6, 0);
      const holder = new Container();
      // A fixed frame keeps every car at the same scale.
      holder.addChild(new Graphics().rect(-76, -146, 152, 148).fill({ color: 0xffffff, alpha: 0.001 }), car.root);
      const image = await this.app.renderer.extract.base64({ target: holder, resolution: 1.5 });
      holder.destroy({ children: true });
      return [kind, image] as const;
    }));
    return Object.fromEntries(entries) as Record<CarKind, string>;
  }

  // ---------- What to show ----------

  show(view: TrainView): void {
    this.view = view;
    const wanted = new Map(view.cars.map((c, i) => [c.id, { car: c, index: i }]));
    if (view.held && !wanted.has(view.held.id)) wanted.set(view.held.id, { car: view.held, index: -1 });
    for (const { car, index } of wanted.values()) {
      const node = this.nodes.get(car.id);
      const dress = `${car.kind} ${JSON.stringify(car.look ?? {})} ${car.trinket === 'owl' ? 'owl' : ''}`;
      if (node) node.leaving = false;
      if (node?.dress === dress) continue;
      const made = createCar(car.kind, car.id * 1.37, { ...(car.look ? { look: car.look } : {}), owl: car.trinket === 'owl' });
      this.carLayer.addChild(made.root);
      // A redecorated car stays exactly where it was.
      const { x, y, alpha } = node ?? { x: slotX(Math.max(index, 0)), y: this.reducedMotion ? 0 : -46, alpha: 0 };
      node?.view.root.destroy({ children: true });
      this.nodes.set(car.id, { view: made, dress, phase: car.id * 1.37, x, y, alpha, leaving: false });
    }
    for (const [id, node] of this.nodes) if (!wanted.has(id)) node.leaving = true;

    const engineDress = `${view.moonlight} ${view.riders.join()}`;
    if (engineDress !== this.engineDress) {
      this.engineDress = engineDress;
      const next = createEngine(view.moonlight, view.riders);
      this.world.addChildAt(next.root, this.world.getChildIndex(this.engine.root));
      this.engine.root.destroy({ children: true });
      this.engine = next;
    }
    this.scenery.visit(view.place);

    while (this.emptySlots.length < view.slots) {
      const slot = createEmptySlot();
      slot.x = slotX(this.emptySlots.length);
      this.slotLayer.addChild(slot);
      this.emptySlots.push(slot);
    }
    this.emptySlots.forEach((slot, i) => { slot.visible = i >= view.cars.length && i < view.slots; });
    this.syncLinks();
  }

  private syncLinks(): void {
    const next: typeof this.linkViews = [];
    this.view.links.forEach((link, i) => {
      const a = this.view.cars[i];
      const b = this.view.cars[i + 1];
      if (!a || !b || link.kind === 'none') return;
      const key = `${Math.min(a.id, b.id)}-${Math.max(a.id, b.id)}-${link.kind}`;
      const old = this.linkViews.find((l) => l.key === key);
      if (old) {
        next.push({ ...old, a: a.id, b: b.id });
      } else {
        const view = this.linkLayer.addChild(createLink(link.kind));
        next.push({ view, a: a.id, b: b.id, age: 0, key });
      }
    });
    for (const old of this.linkViews) if (!next.some((l) => l.key === old.key)) old.view.destroy({ children: true });
    this.linkViews = next;
  }

  /** Pulls back to the whole train when visitors make for cars that are out of view. */
  private showTargets(ids: readonly number[]): void {
    const out = ids.some((id) => {
      const x = this.screenX(this.nodes.get(id)?.x ?? 0);
      return x < 0 || x > this.width - this.right;
    });
    if (!out || this.camera.mode === 'all' || this.view.held) return;
    this.cameraBefore = this.camera.mode;
    this.camera.mode = 'all';
    this.clampCamera();
  }

  /** Brings visitors to the train. They stay until `settleVisit`. */
  encounter(report: EncounterReport): void {
    this.endVisit();
    const homes = report.targets.map((id) => () => this.nodes.get(id)?.x ?? 0);
    const actors = new Visit(report.kind, homes);
    this.visitLayer.addChild(actors.view);
    const shields = this.view.cars.filter((c) => c.kind === 'guard').map((c) => ({ sprite: this.visitLayer.addChildAt(shield(), 0), id: c.id }));
    this.visit = { actors, shields };
    this.showTargets(report.targets);
  }

  settleVisit(won: boolean): void {
    this.visit?.actors.settle(won);
  }

  endVisit(): void {
    this.visit?.actors.view.destroy({ children: true });
    for (const s of this.visit?.shields ?? []) s.sprite.destroy();
    this.visit = null;
    // Goes back to how the player had it, unless they have moved the view since.
    if (this.cameraBefore && this.camera.mode === 'all') {
      this.camera.mode = 'auto';
      this.camera.goalX = ENGINE_FRONT;
      this.clampCamera();
    }
    this.cameraBefore = null;
  }

  private moveVisit(dt: number): void {
    const { visit } = this;
    if (!visit) return;
    for (const { sprite, id } of visit.shields) {
      const node = this.nodes.get(id);
      sprite.position.set(node?.x ?? 0, -70);
      sprite.scale.set(5.2 + Math.sin(this.time * 1.6) * (this.reducedMotion ? 0 : 0.3), 1.5);
      sprite.alpha = node ? 0.26 : 0;
    }
    if (!visit.actors.update(dt, this.reducedMotion)) this.endVisit();
  }

  /** A short shower of sparks over a car, or over the link behind it. */
  celebrate(carId: number, size: 'small' | 'big', overLink = false): void {
    const node = this.nodes.get(carId);
    if (!node || this.reducedMotion) return;
    const count = size === 'big' ? 26 : 9;
    for (let i = 0; i < count; i += 1) {
      const angle = (i / count) * Math.PI * 2;
      this.addPuff(node.x - (overLink ? PITCH / 2 : 0), -88, Math.cos(angle) * (30 + (i % 4) * 16), -46 + Math.sin(angle) * 40, 1.3, size === 'big' ? 0.2 : 0.14, true);
    }
  }

  // ---------- Camera ----------

  private get base(): number {
    return Math.max(0.8, Math.min(this.height / 720, 2));
  }

  /** A phone held upright, where panels open below the train instead of beside it. */
  private get narrow(): boolean {
    return this.width <= NARROW;
  }

  /** A phone held sideways. */
  private get short(): boolean {
    return this.height <= SHORT;
  }

  private get leftSpace(): number {
    return this.narrow ? 12 : LEFT_SPACE;
  }

  /** Space kept free on the right. */
  private get rightGoal(): number {
    if (this.narrow) return 16;
    if (this.short) return this.panelOpen ? 306 : 40;
    if (this.panelOpen) return RIGHT_SPACE;
    if (this.camera.mode === 'all') return 48;
    // A short train always leaves room, so it doesn't jump when the panel opens. A long one uses the space.
    const length = (ENGINE_FRONT - this.tail) * 0.66 * this.base;
    return length < this.width - RIGHT_SPACE - LEFT_SPACE ? RIGHT_SPACE : 96;
  }

  private get clearWidth(): number {
    return Math.max(this.narrow ? 280 : 320, this.width - this.rightGoal - this.leftSpace);
  }

  private get tail(): number {
    return slotX(Math.max(this.view.slots, this.view.cars.length) - 1) - PITCH / 2 - 14;
  }

  private get fitZoom(): number {
    return this.clearWidth / (ENGINE_FRONT - this.tail);
  }

  get night(): number {
    return this.light.night;
  }

  get zoom(): number {
    return this.camera.zoom;
  }

  get showingAll(): boolean {
    return this.camera.mode === 'all';
  }

  private clampCamera(): void {
    const c = this.camera;
    if (c.mode === 'all') c.goalZoom = Math.min(this.fitZoom, 1.15 * this.base);
    if (c.mode === 'auto') c.goalZoom = Math.max(0.66 * this.base, Math.min(this.fitZoom, 1.15 * this.base));
    const back = Math.min(ENGINE_FRONT, this.tail + this.clearWidth / c.goalZoom);
    c.goalX = Math.max(back, Math.min(ENGINE_FRONT, c.goalX));
  }

  panBy(pixels: number): void {
    this.camera.goalX -= pixels / this.camera.goalZoom;
    this.clampCamera();
  }

  /** Zooms while keeping the point under the pointer still. */
  zoomBy(factor: number, screenX = this.width / 2): void {
    const c = this.camera;
    const anchor = c.goalX - (this.width - this.rightGoal - screenX) / c.goalZoom;
    c.mode = 'free';
    c.goalZoom = Math.max(Math.min(this.fitZoom, 0.66 * this.base), Math.min(1.8 * this.base, c.goalZoom * factor));
    c.goalX = anchor + (this.width - this.rightGoal - screenX) / c.goalZoom;
    this.clampCamera();
  }

  toggleAll(): void {
    this.cameraBefore = null;
    this.camera.mode = this.camera.mode === 'all' ? 'auto' : 'all';
    this.clampCamera();
  }

  /** Moves just enough to bring a slot into the clear area. */
  reveal(index: number): void {
    this.clampCamera();
    const c = this.camera;
    const margin = PITCH * 0.8;
    const left = c.goalX - this.clearWidth / c.goalZoom;
    const x = slotX(index);
    if (x + margin > c.goalX) c.goalX = x + margin;
    if (x - margin < left) c.goalX += x - margin - left;
    this.clampCamera();
  }

  private screenX(worldX: number): number {
    return this.width - this.right + (worldX - this.camera.x) * this.camera.zoom;
  }

  toScreen(worldX: number, worldY: number): { x: number; y: number } {
    return { x: this.screenX(worldX), y: this.railY - this.lift + worldY * this.camera.zoom };
  }

  /** How many cars are out of view toward the back (left) and the front (right). */
  hidden(): { back: number; front: number } {
    let back = 0;
    let front = 0;
    this.view.cars.forEach((_, i) => {
      const x = this.screenX(slotX(i));
      if (x < 20) back += 1;
      if (x > this.width - 20) front += 1;
    });
    return { back, front };
  }

  carPosition(id: number): { x: number; y: number } | null {
    const node = this.nodes.get(id);
    return node ? this.toScreen(node.x, node.y) : null;
  }

  /** The nearest of `count` slots to a screen position. */
  slotAt(screenX: number, count: number): number {
    const worldX = this.camera.x + (screenX - (this.width - this.right)) / this.camera.zoom;
    return Math.max(0, Math.min(count - 1, Math.round((slotX(0) - worldX) / PITCH)));
  }

  movePointer(x: number, y: number): void {
    this.pointer = { x, y };
  }

  get pointerPosition(): { readonly x: number; readonly y: number } {
    return this.pointer;
  }

  // ---------- Every frame ----------

  private layout(): void {
    this.measure(this.app.screen.width, this.app.screen.height, 0.57);
    this.clampCamera();
    this.camera.x = this.camera.goalX;
    this.camera.zoom = this.camera.goalZoom;
  }

  private measure(width: number, height: number, rail: number): void {
    this.width = width;
    this.height = height;
    this.railY = Math.round(height * rail);
    this.scenery.resize(width, height, this.railY);
    this.paper.visible = !this.lowQuality && !this.plain;
    this.paper.setSize(width, height + Scenery.SPARE);
    this.setUpReflection();
  }

  /** Paints the whole train and its landscape as one wide picture, in the light it has now. */
  postcard(): HTMLCanvasElement {
    const back = slotX(Math.max(this.view.cars.length, 1) - 1) - PITCH / 2;
    const length = ENGINE_FRONT - back;
    const zoom = Math.min(1.6, 2760 / length);
    const width = Math.round(Math.max(1600, length * zoom + 240));
    const height = Math.round(500 + 250 * zoom);
    const hidden = [this.slotLayer, this.linkLayer, this.visitLayer, this.heldLayer].filter((l) => l.visible);
    for (const layer of hidden) layer.visible = false;
    for (const node of this.nodes.values()) node.view.root.visible = !node.leaving;
    // A postcard is one picture, so it always gets full detail.
    const { plain } = this;
    this.plain = false;
    this.measure(width, height, 0.66);
    this.app.stage.y = 0;
    this.world.scale.set(zoom);
    this.world.position.set(width / 2 - ((ENGINE_FRONT + back) / 2) * zoom, this.railY);
    this.scenery.update(this.distance, this.time, true, this.light, 0);
    this.reflect();
    const texture = RenderTexture.create({ width, height, antialias: true });
    this.app.renderer.render({ container: this.app.stage, target: texture, clear: true });
    const canvas = this.app.renderer.extract.canvas({ target: texture }) as HTMLCanvasElement;
    texture.destroy(true);
    this.plain = plain;
    for (const layer of hidden) layer.visible = true;
    this.layout();
    return canvas;
  }

  private setUpReflection(): void {
    this.reflection?.view.destroy();
    this.reflection?.texture.destroy(true);
    this.reflection?.fade.destroy({ children: true });
    this.reflection = null;
    if (this.lowQuality || this.plain) return;
    // A third of full size, stretched back up, is soft the way water is.
    const texture = RenderTexture.create({ width: Math.ceil(this.width / 3), height: Math.ceil(this.railY * 0.2), antialias: true });
    const view = this.scenery.mirror.addChild(new Sprite(texture));
    view.scale.set(3, -2.55);
    view.position.set(0, this.scenery.shore + texture.height * 2.55 - 3 * this.base);
    view.alpha = 0.5;
    // A blend mode only counts on something inside the container being drawn.
    const fade = new Container();
    const eraser = fade.addChild(new Sprite(fadeUp()));
    eraser.blendMode = 'erase';
    eraser.setSize(texture.width, texture.height);
    this.reflection = { texture, view, fade };
  }

  /** Draws the train again, upside down in the water. */
  private reflect(): void {
    if (!this.reflection) return;
    const { texture, fade } = this.reflection;
    this.app.renderer.render({
      container: this.worldHolder, target: texture, clear: true, clearColor: [0, 0, 0, 0],
      transform: new Matrix().scale(1 / 3, 1 / 3).translate(0, texture.height - this.railY / 3),
    });
    this.app.renderer.render({ container: fade, target: texture, clear: false });
  }

  private addPuff(x: number, y: number, vx: number, vy: number, life: number, size: number, spark = false): void {
    if (this.puffs.length > 140) return;
    const sprite = new Sprite(spark ? glow() : steam());
    sprite.anchor.set(0.5);
    sprite.position.set(x, y);
    sprite.tint = spark ? LINK.bonus : 0xffffff;
    (spark ? this.linkLayer : this.puffLayer).addChild(sprite);
    this.puffs.push({ sprite, age: 0, life, vx, vy, size, spark });
  }

  private frame(dt: number, realDt: number): void {
    for (const callback of this.frameCallbacks) callback(realDt);
    this.time += dt;
    this.speed += ((this.view.travelling ? 190 : 95) - this.speed) * Math.min(1, dt * 0.8);
    this.roll += this.speed * dt;
    this.distance += this.speed * dt * this.camera.zoom;

    const c = this.camera;
    if (this.view.held) this.edgePan(dt);
    this.clampCamera();
    const ease = this.reducedMotion ? 1 : 1 - Math.exp(-dt * 7);
    c.x += (c.goalX - c.x) * ease;
    c.zoom += (c.goalZoom - c.zoom) * ease;
    this.right += (this.rightGoal - this.right) * ease;
    const makeRoom = this.raised || (this.sheetOpen && (this.width <= COMPACT || this.short));
    this.lift += ((makeRoom ? Math.min(Scenery.SPARE, this.height * 0.14) : 0) - this.lift) * ease;
    this.app.stage.y = -this.lift;
    this.world.scale.set(c.zoom);
    this.world.position.set(this.screenX(0), this.railY);

    this.light = lightAt(this.time + this.clock);
    this.scenery.update(this.distance, this.time, this.reducedMotion, this.light, dt);
    this.track.view.tint = this.light.land;
    this.slotLayer.tint = this.light.train;
    this.track.update(this.roll);
    this.moveCars(dt);
    this.moveLinks(dt);
    this.moveVisit(dt);
    this.movePuffs(dt);
    this.reflect();
  }

  private edgePan(dt: number): void {
    const edge = Math.min(90, this.width * 0.13);
    if (this.pointer.x < edge) this.panBy((edge - this.pointer.x) * 9 * dt);
    if (this.pointer.x > this.width - this.right - edge) this.panBy((this.width - this.right - edge - this.pointer.x) * 5 * dt);
  }

  private moveCars(dt: number): void {
    const sway = this.reducedMotion ? 0 : 1;
    const ease = this.reducedMotion ? 1 : 1 - Math.exp(-dt * 13);
    const index = new Map(this.view.cars.map((car, i) => [car.id, i]));
    this.engine.animate(this.time * sway, this.roll, this.light);
    this.engine.body.y = Math.sin(this.time * 6) * 0.5 * sway;

    for (const [id, node] of this.nodes) {
      const held = this.view.held?.id === id;
      let goalX = node.x;
      let goalY = 0;
      if (held) {
        goalX = this.camera.x + (this.pointer.x - (this.width - this.right)) / this.camera.zoom;
        goalY = Math.min(-14, (this.pointer.y - this.railY + this.lift) / this.camera.zoom + 58);
        // Over the storage area it follows all the way down.
        if (this.view.cars.every((c) => c.id !== id)) goalY = (this.pointer.y - this.railY + this.lift) / this.camera.zoom + 58;
      } else if (node.leaving) {
        goalY = -60;
      } else {
        goalX = slotX(index.get(id) ?? 0);
      }
      const grip = held && !this.reducedMotion ? 1 - Math.exp(-dt * 28) : ease;
      const slide = goalX - node.x;
      node.x += slide * grip;
      node.y += (goalY - node.y) * grip;
      node.alpha += ((node.leaving ? 0 : 1) - node.alpha) * ease;
      const parent = held ? this.heldLayer : this.carLayer;
      if (node.view.root.parent !== parent) parent.addChild(node.view.root);
      node.view.root.position.set(node.x, node.y);
      node.view.root.alpha = node.alpha;
      node.view.root.rotation = held ? Math.max(-0.12, Math.min(0.12, slide * 0.004)) * sway : 0;
      node.view.body.y = Math.sin(this.time * 5.2 + node.phase) * 0.8 * sway;
      node.view.body.rotation = Math.sin(this.time * 1.9 + node.phase) * 0.006 * sway;
      // Cars out of sight are neither moved nor drawn, so a very long train costs no more than a screenful.
      const x = this.screenX(node.x);
      const room = PITCH * this.camera.zoom;
      node.view.root.visible = held || (x > -room && x < this.width + room);
      if (node.view.root.visible) node.view.animate(this.time * sway, held ? 0 : this.roll, this.light);
      if (node.leaving && node.alpha < 0.02) {
        node.view.root.destroy({ children: true });
        this.nodes.delete(id);
      }
    }
  }

  private moveLinks(dt: number): void {
    for (const link of this.linkViews) {
      const a = this.nodes.get(link.a);
      const b = this.nodes.get(link.b);
      if (!a || !b) continue;
      link.age += dt;
      // Links wait for the cars to settle, then swing into place.
      const apart = Math.abs(Math.abs(a.x - b.x) - PITCH) + Math.abs(a.y) + Math.abs(b.y);
      const goal = apart < 40 ? 1 : 0;
      link.view.alpha += (goal - link.view.alpha) * Math.min(1, dt * 12);
      link.view.position.set((a.x + b.x) / 2, -90 + (this.reducedMotion ? 0 : Math.sin(this.time * 2.4 + link.a) * 0.8));
      const pop = this.reducedMotion ? 0 : Math.max(0, 1 - link.age / 0.5);
      link.view.scale.set(1 + pop * 0.35);
    }
  }

  private movePuffs(dt: number): void {
    this.puffTimer -= dt;
    if (!this.reducedMotion && this.puffTimer <= 0) {
      this.puffTimer = 0.26;
      this.view.cars.forEach((car, i) => {
        const spot = CHIMNEY[car.kind];
        const node = this.nodes.get(car.id);
        if (spot && node && node !== this.nodes.get(this.view.held?.id ?? -1) && (Math.floor(this.time * 4) + i) % 3 === 0) {
          this.addPuff(node.x + spot.x, node.y + spot.y, -this.speed * 0.25, -14, 2, 0.16);
        }
      });
    }
    if (this.view.moonlight && !this.reducedMotion && Math.floor(this.time * 9) !== Math.floor((this.time - dt) * 9)) {
      const n = Math.floor(this.time * 9);
      this.addPuff(-70 + ((n * 37) % 60), -20 - ((n * 53) % 64), -this.speed * 0.8, -8 + ((n * 17) % 14), 2.6, 0.13, true);
    }
    this.puffs = this.puffs.filter((p) => {
      p.age += dt;
      const t = p.age / p.life;
      if (t >= 1 || (this.reducedMotion && p.spark)) {
        p.sprite.destroy();
        return false;
      }
      p.vx *= 1 - dt * (p.spark ? 1.6 : 0.3);
      p.vy += p.spark ? 40 * dt : 5 * dt;
      p.sprite.x += p.vx * dt;
      p.sprite.y += p.vy * dt;
      p.sprite.scale.set(p.size * (p.spark ? 1 - t * 0.5 : 0.35 + t * 1.3));
      p.sprite.alpha = p.spark ? 1 - t * t : (1 - t) * 0.5;
      return true;
    });
  }
}

/** Bonuses are a fine arc of warm light, secrets a double arc with a bright center, penalties a jagged dim line. */
function createLink(kind: Exclude<Link['kind'], 'none'>): Container {
  const view = new Container();
  const g = new Graphics();
  if (kind === 'penalty') {
    const points = [-30, 4, -21, 10, -14, 0, -5, 11, 4, 1, 12, 11, 21, 2, 30, 8];
    g.poly(points, false).stroke({ width: 6, color: 0xffffff, alpha: 0.6, join: 'round', cap: 'round' });
    g.poly(points, false).stroke({ width: 2.4, color: LINK.penalty, join: 'miter', cap: 'round' });
    view.addChild(g);
    return view;
  }
  const secret = kind === 'secret';
  const half = CAR_WIDTH * 0.36;
  const halo = view.addChild(new Sprite(glow()));
  halo.anchor.set(0.5);
  halo.y = 6;
  halo.scale.set(secret ? 1.5 : 1.15, secret ? 0.8 : 0.55);
  halo.tint = LINK[kind];
  const arc = (y: number, sag: number) => g.moveTo(-half, y).quadraticCurveTo(0, y + sag, half, y);
  arc(-4, 26).stroke({ width: 7, color: LINK[kind], alpha: 0.35, cap: 'round' });
  arc(-4, 26).stroke({ width: 2.4, color: 0xffffff, cap: 'round' });
  if (secret) arc(-12, 26).stroke({ width: 1.4, color: 0xffffff, alpha: 0.85, cap: 'round' });
  for (const x of [-half, half]) g.circle(x, -4, 3.200).fill(0xffffff);
  if (secret) g.star(0, 9, 4, 8, 2.600).fill(0xffffff);
  view.addChild(g);
  return view;
}
