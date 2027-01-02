import { useSyncExternalStore } from 'react';
import { CAR, SECRET_PAIRS, type CarKind, type SecretId } from '../content/cars';
import { Sound, type Effect } from '../audio/sound';
import { FIND, type FindId } from '../content/finds';
import { STAMPS } from '../content/stamps';
import { ENCOUNTER_TUNING } from '../content/routes';
import { TUNING } from '../content/tuning';
import { WAVE_LINES } from '../content/waves';
import { pairLink } from '../core/economy';
import { aboard } from '../core/finds';
import { formatCost, formatDelta } from '../core/format';
import {
  act, applyAway, canStartTrip, findCar, isFull, isUnlocked, newGame, previewPlacements, previewTrain, priceOf, reportOf, tick,
  type Action, type Car, type GameEvent, type GameState, type LookPatch, type Placement, type Source, scout, tripLength, canSpecialize, requestMet, requestNow,
} from '../core/game';
import { Scene } from '../render/scene';
import { drawPostcard } from './postcard';
import { backUp, deserialize, load, REAL_KEY, save, serialize, TEST_KEY } from '../save/save';

export type Panel = 'build' | 'storage' | 'decorate' | 'finds' | 'notebook';

export interface Toast {
  readonly key: number;
  readonly text: string;
  readonly detail?: string;
  readonly expires: number;
}

export interface Drag {
  readonly source: Source;
  readonly car: Car;
  readonly placements: readonly Placement[];
  /** Slot under the pointer, or null while over the bottom drop area. */
  readonly over: number | null;
}

export interface LinkFlash {
  readonly key: number;
  readonly a: number;
  readonly b: number;
  readonly text: string;
  readonly good: boolean;
  readonly expires: number;
}

export interface Ui {
  readonly panel: Panel | null;
  readonly settings: boolean;
  readonly selected: number | null;
  readonly hovered: number | null;
  readonly drag: Drag | null;
  readonly toasts: readonly Toast[];
  readonly flashes: readonly LinkFlash[];
  readonly rateChange: { readonly key: number; readonly delta: number; readonly expires: number } | null;
  readonly discovery: SecretId | null;
  readonly away: { readonly seconds: number; readonly coins: number; readonly capped: boolean } | null;
  /** Another window took over, so this one stopped to protect the save. */
  readonly elsewhere: boolean;
  readonly saveFailed: boolean;
  readonly showingAll: boolean;
  /** The route cards are open. */
  readonly routes: boolean;
  /** The route card being looked at, so its targets can be marked on the train. */
  readonly scouting: number | null;
  readonly arrival: Extract<GameEvent, { type: 'arrived' }> | null;
  /** The order to go back to after serving a request, until the next trip. */
  readonly home: readonly number[] | null;
  /** The find shown in the Finds tab. */
  readonly find: FindId | null;
  /** The arrival gate of the next region is on screen. */
  readonly gate: boolean;
  readonly postcard: HTMLCanvasElement | null;
  readonly page: NotebookPage;
  readonly pictures: Partial<Record<CarKind, string>>;
}

/** The encounter banner stays this long after visitors arrive. */
const ENCOUNTER_SECONDS = 20;

export const playing = (game: GameState) => {
  const { trip } = game;
  const into = trip ? trip.elapsed - tripLength(game) * ENCOUNTER_TUNING.at : -1;
  return trip && into >= 0 && into < ENCOUNTER_SECONDS ? (trip.encounter ?? scout(game, trip.route)) : null;
};

export type Graphics = 'auto' | 'full' | 'light';
export type NotebookPage = 'notes' | 'specialties' | 'journey' | 'stamps';

export interface Snapshot {
  readonly game: GameState;
  readonly ui: Ui;
}

const SOUND_KEY = 'long-train-home.sound';
const MOTION_KEY = 'long-train-home.reduced-motion';
const GRAPHICS_KEY = 'long-train-home.graphics';
const SAVE_EVERY = 10;
/** Slower than this for a while, and automatic graphics switch to light. Phones saving power run at 30. */
const SLOW_FPS = 27;
const FPS_WINDOW = 4;
const DRAG_THRESHOLD = 6;
/** Fingers wobble more than a mouse does. */
const TOUCH_THRESHOLD = 10;
/** Pointers this close to the bottom edge are over the "store" area. */
const DROP_AREA = 132;
/** How long a finger rests on a car before the car lifts. */
const HOLD_MS = 280;

/** True on phones and tablets, where nothing can be hovered and there are no keys. */
export const TOUCH = window.matchMedia('(hover: none) and (pointer: coarse)').matches;

const freshSeed = (): number => crypto.getRandomValues(new Uint32Array(1))[0] ?? 1;

export class Session {
  // ?quality=full never steps down, and ?quality=low draws fewer pixels, for slow computers and automated tests.
  private readonly asked = new URLSearchParams(window.location.search).get('quality');
  private readonly lowQuality = this.asked === 'low';
  readonly scene = new Scene(this.lowQuality);
  readonly dev = new URLSearchParams(window.location.search).get('dev') === '1';
  /** Development only. */
  speed = 1;
  volumes = { music: 0.6, effects: 0.6 };
  graphics: Graphics = 'auto';
  /** Automatic graphics found this device too slow for full detail. */
  struggling = false;
  private pace = { frames: 0, seconds: -FPS_WINDOW, slow: 0 };
  private readonly sound: Sound;
  private readonly key = this.dev ? TEST_KEY : REAL_KEY;
  private snapshot: Snapshot;
  private readonly listeners = new Set<() => void>();
  private readonly pins = new Set<() => void>();
  private sinceNotify = 0;
  private sinceSave = 0;
  private counter = 0;
  private pressed: { source: Source; x: number; y: number; touch: boolean } | null = null;
  private holdTimer = 0;
  /** Where a finger that is swiping the train along was last seen. */
  private swipeX: number | null = null;
  private justDragged = false;
  /** Whether the scene has been told about the current drag. */
  private aimed = false;

  constructor() {
    const loaded = load(window.localStorage, this.key);
    const game = loaded.status === 'loaded' || loaded.status === 'restored' ? loaded.state : newGame(Date.now(), freshSeed());
    this.snapshot = {
      game,
      ui: {
        panel: game.train.length === 0 ? 'build' : null, settings: false, selected: null, hovered: null, drag: null,
        toasts: [], flashes: [], rateChange: null, discovery: null, away: null, elsewhere: false, saveFailed: false,
        showingAll: false, pictures: {}, routes: false, scouting: null, arrival: null, home: null, find: null, gate: false, postcard: null, page: 'notes',
      },
    };
    if (loaded.status === 'restored') this.toast('Your save was damaged', 'The backup from your last stop is running instead, so a little may be missing.', 20);
    if (loaded.status === 'damaged') {
      this.toast('Your save could not be read', 'A copy was kept, and a new train is ready. You can import a backup in Settings.', 20);
    }
    const stored = window.localStorage.getItem(MOTION_KEY);
    this.scene.reducedMotion = stored === null ? window.matchMedia('(prefers-reduced-motion: reduce)').matches : stored === '1';
    this.markMotion();
    try {
      const [music, effects] = JSON.parse(window.localStorage.getItem(SOUND_KEY) ?? '[0.6, 0.6]') as unknown[];
      const volume = (v: unknown) => (typeof v === 'number' && v >= 0 && v <= 1 ? v : 0.6);
      this.volumes = { music: volume(music), effects: volume(effects) };
    } catch {
      // Unreadable settings fall back to the defaults.
    }
    this.sound = new Sound(this.volumes, () => {
      const cars = { food: 0, quiet: 0, nature: 0, lively: 0, neutral: 0 };
      for (const c of this.game.train) cars[CAR[c.kind].type] += 1;
      return { cars, night: this.scene.night, travelling: this.game.trip !== null };
    });
    this.comeBack();
  }

  private markMotion(): void {
    document.documentElement.dataset.still = this.scene.reducedMotion ? 'yes' : 'no';
  }

  async start(parent: HTMLElement): Promise<void> {
    const graphics = window.localStorage.getItem(GRAPHICS_KEY);
    if (graphics === 'full' || graphics === 'light') this.graphics = graphics;
    await this.scene.start(parent);
    this.applyGraphics();
    this.scene.onFrame((dt) => this.frame(dt));
    this.showTrain();
    document.addEventListener('visibilitychange', () => {
      this.sound.setHidden(document.hidden);
      if (document.hidden) this.leave();
      else this.returnFromHidden();
    });
    // Phones only allow sound once a finger lifts.
    for (const kind of ['pointerdown', 'pointerup', 'click', 'keydown'] as const) window.addEventListener(kind, () => this.sound.wake());
    window.addEventListener('click', (e) => {
      if (e.target instanceof Element && e.target.closest('.tab, .plain, .close, .find-tile, .round, .trip-ready')) this.play('press');
    });
    window.addEventListener('pagehide', () => this.leave());
    window.addEventListener('storage', (e) => {
      if (e.key === this.key && !document.hidden) this.setUi({ elsewhere: true, drag: null });
    });
    window.addEventListener('pointermove', (e) => this.pointerMove(e));
    window.addEventListener('pointerup', (e) => this.pointerUp(e));
    window.addEventListener('resize', () => this.cancelDrag());
    window.addEventListener('pointercancel', () => this.cancelDrag());
    this.setUi({ pictures: await this.scene.pictures() });
  }

  // ---------- Store ----------

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  readonly get = (): Snapshot => this.snapshot;

  get game(): GameState {
    return this.snapshot.game;
  }

  get ui(): Ui {
    return this.snapshot.ui;
  }

  private notify(): void {
    this.sinceNotify = 0;
    for (const listener of this.listeners) listener();
  }

  setUi(patch: Partial<Ui>): void {
    this.snapshot = { ...this.snapshot, ui: { ...this.ui, ...patch } };
    this.scene.raised = this.ui.routes;
    this.scene.sheetOpen = this.ui.panel !== null || this.ui.selected !== null;
    this.notify();
  }

  private setGame(game: GameState): void {
    this.snapshot = { ...this.snapshot, game };
  }

  /** Keeps an element attached to something on the train. `place` runs every frame. */
  pin(place: () => void): () => void {
    this.pins.add(place);
    return () => this.pins.delete(place);
  }

  // ---------- Actions ----------

  readonly dispatch = (action: Action): boolean => {
    const before = this.game;
    const { state, events } = act(before, action);
    if (events.length === 0) return false;
    this.setGame(state);
    this.react(events, before);
    this.showTrain();
    this.notify();
    this.save();
    return true;
  };

  putBack(): void {
    const { home } = this.ui;
    this.setUi({ arrival: null, home: null });
    if (home) this.dispatch({ type: 'putBack', train: home });
  }

  /** Says so when a move has just made the train what the next town asked for. */
  private praiseRequest(before: GameState): void {
    const now = requestNow(this.game);
    if (now?.met && !requestMet(before.train, now.spec.id)) this.toast(`Ready for the ${now.spec.name}`, 'It pays for as long as you keep it up.', 5);
  }

  private expiry(seconds: number): number {
    return performance.now() + seconds * 1000;
  }

  toast(text: string, detail?: string, seconds = 6): void {
    const toast: Toast = { key: (this.counter += 1), text, expires: this.expiry(seconds), ...(detail ? { detail } : {}) };
    this.setUi({ toasts: [...this.ui.toasts, toast].slice(-3) });
  }

  private rateChanged(delta: number): void {
    if (Math.abs(delta) < 1e-9) return;
    this.setUi({ rateChange: { key: (this.counter += 1), delta, expires: this.expiry(3.5) } });
  }

  /** Names each link that has just formed, so a changed number always has a visible reason. */
  private flashNewLinks(before: GameState): void {
    const list = (state: GameState) => reportOf(state).links.flatMap((link, i) => {
      const a = state.train[i];
      const b = state.train[i + 1];
      return a && b && link.kind !== 'none' ? [{ a: a.id, b: b.id, link, key: `${Math.min(a.id, b.id)}-${Math.max(a.id, b.id)}-${link.kind}` }] : [];
    });
    const old = new Set(list(before).map((l) => l.key));
    const fresh = list(this.game).filter((l) => !old.has(l.key)).map((l): LinkFlash => ({
      key: (this.counter += 1), a: l.a, b: l.b, good: l.link.effect > 0, expires: this.expiry(3.5), text: l.link.flavor,
    }));
    if (fresh.length) this.setUi({ flashes: fresh });
  }

  private react(events: readonly GameEvent[], before: GameState): void {
    for (const event of events) {
      switch (event.type) {
        case 'layout':
          this.play('place');
          this.rateChanged(event.delta);
          this.flashNewLinks(before);
          this.praiseRequest(before);
          break;
        case 'specialized':
          this.play('milestone');
          this.rateChanged(event.delta);
          this.scene.celebrate(event.id, 'big');
          break;
        case 'bought': {
          this.play('buy');
          this.rateChanged(event.delta);
          this.flashNewLinks(before);
          if (event.stored) {
            this.toast(`${CAR[event.car.kind].name} is in storage`, 'The train is full. Open Storage and drag it onto a car to swap them.');
          } else {
            this.scene.reveal(this.game.train.findIndex((c) => c.id === event.car.id));
          }
          break;
        }
        case 'slot':
          this.play('buy');
          this.scene.reveal(event.slots - 1);
          break;
        case 'upgraded':
          this.play(event.milestone ? 'milestone' : 'upgrade');
          this.rateChanged(event.delta);
          this.scene.celebrate(event.id, event.milestone ? 'big' : 'small');
          if (event.milestone) {
            const car = findCar(this.game, event.id);
            const name = car ? CAR[car.kind].name : 'This car';
            this.toast(`Level ${event.milestone}!`, car?.kind === 'guard' ? 'Sturdier than ever.' : car && canSpecialize(car) ? `${name} now earns double, and can choose a specialty.` : `${name} now earns double.`);
          }
          break;
        case 'discovered': {
          this.play('secret', 0.2);
          this.setUi({ discovery: event.pair });
          const cars = SECRET_PAIRS.find((p) => p.id === event.pair)?.cars;
          const i = this.game.train.findIndex((c, n) => {
            const next = this.game.train[n + 1];
            return next && cars?.includes(c.kind) && pairLink(c.kind, next.kind, true).secret?.id === event.pair;
          });
          const car = this.game.train[i];
          if (car) this.scene.celebrate(car.id, 'big', true);
          break;
        }
        case 'departed':
          this.play('depart');
          this.setUi({ routes: false, scouting: null, arrival: null, home: null });
          break;
        case 'styled':
          this.play('paint');
          for (const id of event.ids.slice(0, 1)) this.scene.celebrate(id, 'small');
          break;
        case 'collected':
          this.play(FIND[event.find.id].rarity);
          this.toast(`${FIND[event.find.id].name} is yours`, FIND[event.find.id].effect);
          break;
        case 'rerolled':
        case 'renamed':
          break;
        case 'visitors':
          this.scene.encounter(event.report);
          this.play('visitor');
          break;
        case 'encounter':
          this.scene.settleVisit(event.report.won);
          this.play(event.report.won ? 'won' : 'lost');
          break;
        case 'arrived':
          this.scene.endVisit();
          this.setUi({ arrival: event, home: event.home });
          backUp(window.localStorage, this.key, this.game);
          // Asks the browser not to clear the save when it tidies up. Firefox would interrupt with a question, so it is left alone.
          if (event.stop === 5 && !navigator.userAgent.includes('Firefox')) void navigator.storage?.persist?.().catch(() => false);
          this.play('arrive');
          this.play(FIND[event.find.id].rarity, 0.8);
          break;
        case 'goal':
          this.play('legendary', 0.4);
          this.select(null);
          this.setUi({ gate: true, routes: false, arrival: null });
          break;
        case 'greeted': {
          const { kind, id, name } = event.car;
          const lines = WAVE_LINES[kind];
          this.play('common');
          this.scene.celebrate(id, 'small');
          this.toast(lines[event.line % lines.length] ?? '', `From ${name ?? `the ${CAR[kind].name}`}, with a tip of ${formatCost(event.tip)} coins`, 7);
          break;
        }
        case 'stamped': {
          const [first] = event.stamps;
          this.play('milestone', 0.5);
          this.toast(
            event.stamps.length > 1 ? `${event.stamps.length} new stamps` : `New stamp: ${STAMPS.find((s) => s.id === first)?.name ?? ''}`,
            event.stamps.length > 1 ? 'They’re in the Notebook, under Stamps.' : STAMPS.find((s) => s.id === first)?.goal,
          );
          break;
        }
      }
    }
  }

  // ---------- Time ----------

  private frame(dt: number): void {
    this.aim();
    for (const place of this.pins) place();
    if (this.ui.elsewhere || document.hidden) return;
    this.watchPace(dt);
    // A long gap means the computer slept, so it counts as time away.
    if (dt > 5) {
      this.comeBack();
      return;
    }
    const { state, events } = tick(this.game, dt * this.speed, Date.now());
    this.setGame(state);
    if (events.length) {
      this.react(events, state);
      this.showTrain();
      this.save();
    }
    this.sinceSave += dt;
    if (this.sinceSave >= SAVE_EVERY) this.save();
    this.sinceNotify += dt;
    if (this.sinceNotify >= 0.12) {
      this.expire();
      this.notify();
    }
  }

  get dialogOpen(): boolean {
    const { away, settings, gate, postcard } = this.ui;
    return Boolean(away ?? postcard) || settings || gate;
  }

  /** Something large sits where notices appear. They wait until it is gone, so a new stamp is never missed. */
  get covered(): boolean {
    const { arrival, discovery } = this.ui;
    return Boolean(arrival ?? discovery ?? playing(this.game)) || this.dialogOpen;
  }

  private expire(): void {
    const now = performance.now();
    const { flashes, rateChange } = this.ui;
    let { toasts } = this.ui;
    if (this.covered && toasts.some((t) => t.expires < now + 4000)) {
      toasts = toasts.map((t) => ({ ...t, expires: Math.max(t.expires, now + 5000) }));
      this.setUi({ toasts });
    }
    if (toasts.some((t) => t.expires < now) || flashes.some((f) => f.expires < now) || (rateChange && rateChange.expires < now)) {
      this.snapshot = {
        ...this.snapshot,
        ui: {
          ...this.ui,
          toasts: toasts.filter((t) => t.expires >= now),
          flashes: flashes.filter((f) => f.expires >= now),
          rateChange: rateChange && rateChange.expires >= now ? rateChange : null,
        },
      };
    }
  }

  /** Pays for time since the train was last seen, with a panel if it was long enough to matter. */
  private comeBack(): void {
    const { state, seconds, coins, capped } = applyAway(this.game, Date.now());
    this.setGame(state);
    this.save();
    if (seconds >= TUNING.awayPanelSeconds && coins >= 1) this.setUi({ away: { seconds, coins, capped } });
    else this.notify();
  }

  private leave(): void {
    if (this.ui.elsewhere) return;
    this.cancelDrag();
    this.setGame({ ...this.game, lastSeen: Date.now() });
    this.save();
  }

  private returnFromHidden(): void {
    // Another window may have played on while this one was hidden. The newest save wins.
    const saved = load(window.localStorage, this.key);
    if (saved.status === 'loaded' && saved.state.lastSeen > this.game.lastSeen) {
      this.setGame(saved.state);
      this.scene.panelOpen = false;
      this.setUi({ selected: null, elsewhere: false });
      this.showTrain();
    }
    this.comeBack();
  }

  // ---------- Saves ----------

  save(): void {
    this.sinceSave = 0;
    if (this.ui.elsewhere) return;
    const ok = save(window.localStorage, this.key, this.game);
    if (ok === this.ui.saveFailed) this.setUi({ saveFailed: !ok });
  }

  exportSave = (): string => serialize(this.game);

  /** Throws SaveError with a readable message if the text can't be used. */
  importSave(text: string): void {
    this.replaceGame({ ...deserialize(text), lastSeen: Date.now() });
    this.toast('Save imported');
  }

  replaceGame(game: GameState): void {
    this.setGame(game);
    this.scene.panelOpen = false;
    this.setUi({ selected: null, drag: null, away: null, discovery: null, flashes: [], rateChange: null, routes: false, scouting: null, arrival: null, home: null, gate: false, postcard: null });
    this.showTrain();
    this.save();
  }

  makePostcard(): void {
    const art = this.scene.postcard();
    this.setUi({ postcard: drawPostcard(art, this.game), gate: false });
    this.play('paint');
    this.dispatch({ type: 'postcard' });
  }

  reset(): void {
    this.replaceGame(newGame(Date.now(), freshSeed()));
    this.setUi({ settings: false, panel: 'build' });
  }

  get reducedMotion(): boolean {
    return this.scene.reducedMotion;
  }

  setReducedMotion(on: boolean): void {
    this.scene.reducedMotion = on;
    window.localStorage.setItem(MOTION_KEY, on ? '1' : '0');
    this.markMotion();
    this.notify();
  }

  get runsLight(): boolean {
    return this.graphics === 'light' || (this.graphics === 'auto' && this.struggling);
  }

  private applyGraphics(): void {
    document.documentElement.dataset.quality = this.lowQuality || this.runsLight ? 'low' : 'full';
    this.scene.setPlain(this.runsLight);
  }

  setGraphics(graphics: Graphics): void {
    this.graphics = graphics;
    this.struggling = false;
    this.pace = { frames: 0, seconds: 0, slow: 0 };
    window.localStorage.setItem(GRAPHICS_KEY, graphics);
    this.applyGraphics();
    this.notify();
  }

  /** Steps down to light graphics after two slow stretches in a row. */
  private watchPace(dt: number): void {
    if (this.graphics !== 'auto' || this.struggling || this.asked !== null) return;
    const { pace } = this;
    // One long pause, such as switching windows, says nothing about speed.
    if (dt > 0.5) {
      this.pace = { frames: 0, seconds: 0, slow: pace.slow };
      return;
    }
    pace.seconds += dt;
    if (pace.seconds > 0) pace.frames += 1;
    if (pace.seconds < FPS_WINDOW) return;
    const slow = pace.frames / pace.seconds < SLOW_FPS ? pace.slow + 1 : 0;
    this.pace = { frames: 0, seconds: 0, slow };
    if (slow < 2) return;
    this.struggling = true;
    this.applyGraphics();
  }

  setVolumes(volumes: { music: number; effects: number }): void {
    this.volumes = volumes;
    this.sound.setVolumes(volumes);
    window.localStorage.setItem(SOUND_KEY, JSON.stringify([volumes.music, volumes.effects]));
    this.notify();
  }

  private readonly hintsSince = new Map<string, number>();

  /** Help fades after a while, so it never nags. */
  hintIsFresh(hint: string, seconds = 40): boolean {
    const since = this.hintsSince.get(hint) ?? performance.now();
    this.hintsSince.set(hint, since);
    return performance.now() - since < seconds * 1000;
  }

  play(name: Effect, after = 0): void {
    this.sound.play(name, after);
  }

  // ---------- Dragging ----------

  /** The train as shown, including a car being tried out. */
  shownTrain(): readonly Car[] {
    const { drag } = this.ui;
    if (!drag) return this.game.train;
    if (drag.over === null) return this.game.train.filter((c) => c.id !== drag.car.id);
    return previewTrain(this.game, drag.source, drag.over) ?? this.game.train;
  }

  private showTrain(): void {
    const cars = this.shownTrain();
    this.scene.show({
      cars, links: reportOf(this.game, cars).links, slots: this.game.slots,
      held: this.ui.drag?.car ?? null, travelling: this.game.trip !== null,
      place: this.game.trip?.route.scenery ?? null, moonlight: this.game.collection.moonlight, riders: aboard(this.game),
    });
  }

  /** Call from pointerdown on anything that can be dragged. A drag starts once the pointer moves. */
  press(source: Source, event: { button: number; clientX: number; clientY: number; pointerType: string; isPrimary: boolean }): void {
    if (event.button !== 0 || !event.isPrimary) return;
    this.justDragged = false;
    const touch = event.pointerType === 'touch';
    this.pressed = { source, x: event.clientX, y: event.clientY, touch };
    window.clearTimeout(this.holdTimer);
    // Resting a finger on a car lifts it. Cards in the tray lift when pulled upward instead, because swiping them scrolls.
    if (touch && this.onTrain(source)) {
      this.scene.movePointer(event.clientX, event.clientY);
      // Finger movement arrives once per frame. After a stutter, let what is waiting arrive before calling it a hold.
      const { pressed } = this;
      this.holdTimer = window.setTimeout(() => {
        requestAnimationFrame(() => requestAnimationFrame(() => { if (pressed && this.pressed === pressed) this.lift(); }));
      }, HOLD_MS);
    }
  }

  /** True right after a drag, so the click that ends it can be ignored. */
  wasDrag(): boolean {
    const was = this.justDragged;
    this.justDragged = false;
    return was;
  }

  private onTrain(source: Source): boolean {
    return 'id' in source && this.game.train.some((c) => c.id === source.id);
  }

  private canDrag(source: Source): boolean {
    if ('id' in source) return true;
    return isUnlocked(this.game, source.buy) && priceOf(this.game, source.buy) <= this.game.coins;
  }

  /** Starts dragging whatever is pressed. */
  private lift(): void {
    const { pressed } = this;
    if (!pressed || this.ui.drag) return;
    const { source } = pressed;
    const car: Car | null = 'id' in source ? findCar(this.game, source.id) : { id: this.game.nextId, kind: source.buy, level: 1 };
    if (!car || !this.canDrag(source)) {
      this.pressed = null;
      return;
    }
    this.setUi({ drag: { source, car, placements: previewPlacements(this.game, source), over: null }, hovered: null, settings: false });
    this.aimed = false;
    this.aim();
  }

  private pointerMove(event: PointerEvent): void {
    if (!event.isPrimary) return;
    // The button came up somewhere we never heard about, such as outside the window.
    if (event.pointerType === 'mouse' && event.buttons === 0 && (this.pressed || this.ui.drag)) this.cancelDrag();
    if (this.swipeX !== null) {
      this.scene.panBy(event.clientX - this.swipeX);
      this.swipeX = event.clientX;
      return;
    }
    this.scene.movePointer(event.clientX, event.clientY);
    const { pressed } = this;
    if (pressed && !this.ui.drag) {
      const dx = event.clientX - pressed.x;
      const dy = event.clientY - pressed.y;
      if (Math.hypot(dx, dy) < (pressed.touch ? TOUCH_THRESHOLD : DRAG_THRESHOLD)) return;
      window.clearTimeout(this.holdTimer);
      if (pressed.touch && Math.abs(dx) > Math.abs(dy)) {
        // A sideways swipe scrolls: the browser moves the tray, and we move the train.
        if (this.onTrain(pressed.source)) this.swipeX = event.clientX;
        this.pressed = null;
        return;
      }
      this.lift();
    }
    this.aim();
  }

  /** Finds the slot under the pointer. Runs every frame too, because the view can pan while the pointer rests. */
  private aim(): void {
    const { drag } = this.ui;
    if (!drag) return;
    const { x, y } = this.scene.pointerPosition;
    const over = y > window.innerHeight - Math.min(DROP_AREA, window.innerHeight * 0.28) ? null : this.scene.slotAt(x, drag.placements.length);
    if (over === drag.over && this.aimed) return;
    this.aimed = true;
    this.setUi({ drag: { ...drag, over } });
    this.showTrain();
  }

  /** The click that follows a release arrives before the timeout. */
  private ignoreClick(): void {
    this.justDragged = true;
    setTimeout(() => { this.justDragged = false; }, 0);
  }

  private pointerUp(event: PointerEvent): void {
    if (!event.isPrimary) return;
    window.clearTimeout(this.holdTimer);
    if (this.swipeX !== null) this.ignoreClick();
    this.swipeX = null;
    // Letting go outside the window means "never mind".
    if (event.clientX < 0 || event.clientY < 0 || event.clientX > window.innerWidth || event.clientY > window.innerHeight) this.cancelDrag();
    this.pressed = null;
    const { drag } = this.ui;
    if (!drag) return;
    this.ignoreClick();
    this.setUi({ drag: null });
    const fromTrain = 'id' in drag.source && this.game.train.some((c) => c.id === drag.car.id);
    if (drag.over !== null) this.dispatch({ type: 'place', source: drag.source, index: drag.over });
    else if (fromTrain) this.dispatch({ type: 'store', id: drag.car.id });
    this.showTrain();
  }

  cancelDrag(): void {
    window.clearTimeout(this.holdTimer);
    this.swipeX = null;
    this.pressed = null;
    if (!this.ui.drag) return;
    this.setUi({ drag: null });
    this.showTrain();
  }

  // ---------- Shortcuts used by buttons and keys ----------

  select(id: number | null): void {
    this.scene.panelOpen = this.ui.panel !== 'decorate' && id !== null && findCar(this.game, id) !== null;
    // The route sheet would sit on top of the car's panel.
    this.setUi({ selected: id, hovered: null, ...(id === null ? {} : { routes: false, scouting: null }) });
    const index = this.game.train.findIndex((c) => c.id === id);
    if (index >= 0) this.scene.reveal(index);
  }

  /** Selects the neighbor of the selected car. +1 is toward the back. */
  step(offset: 1 | -1): void {
    const { train } = this.game;
    if (train.length === 0) return;
    const now = train.findIndex((c) => c.id === this.ui.selected);
    const next = train[now < 0 ? 0 : Math.max(0, Math.min(train.length - 1, now + offset))];
    if (!next) return;
    this.select(next.id);
    // Keep keyboard focus on the car the keys now act on.
    document.querySelector<HTMLElement>(`[data-testid=car][data-id="${next.id}"]`)?.focus({ preventScroll: true });
  }

  nudge(offset: 1 | -1): void {
    const id = this.ui.selected;
    const index = this.game.train.findIndex((c) => c.id === id);
    if (id === null || index < 0) return;
    if (this.dispatch({ type: 'place', source: { id }, index: index + offset })) this.scene.reveal(index + offset);
  }

  undo(): void {
    if (!this.dispatch({ type: 'undo' })) return;
    this.toast('Undone', undefined, 2.5);
  }

  togglePanel(panel: Panel): void {
    this.openPanel(this.ui.panel === panel ? null : panel);
  }

  openPanel(panel: Panel | null): void {
    // Decorating replaces the car panel, and starts with a car to dress.
    const { selected } = this.ui;
    const before = this.ui.panel;
    if (panel === 'decorate') this.select(selected ?? this.game.train[0]?.id ?? null);
    else this.select(before === 'decorate' || panel === 'finds' || panel === 'notebook' ? null : selected);
    this.setUi({ panel, routes: false, scouting: null });
    this.scene.panelOpen = panel !== 'decorate' && this.ui.selected !== null;
  }

  /** Space, or the button at the top. */
  toggleRoutes(): void {
    if (!canStartTrip(this.game)) return;
    const routes = !this.ui.routes;
    if (routes) this.select(null);
    this.setUi({ routes, scouting: null, arrival: null });
  }

  wear(id: number, look: LookPatch): void {
    this.dispatch({ type: 'decorate', id, look });
  }

  toggleAll(): void {
    this.scene.toggleAll();
    this.setUi({ showingAll: this.scene.showingAll });
  }

  zoomBy(factor: number, x?: number): void {
    this.scene.zoomBy(factor, x);
    if (this.ui.showingAll) this.setUi({ showingAll: false });
  }

  describePrice(kind: CarKind): string {
    const price = priceOf(this.game, kind);
    return `${CAR[kind].name}, ${formatCost(price)} coins${isFull(this.game) ? ', goes to storage' : ''}`;
  }

  describeCar(car: Car, index: number): string {
    const earns = reportOf(this.game).cars[index]?.earnings ?? 0;
    return `${car.name ? `${car.name}, ` : ''}${CAR[car.kind].name}, level ${car.level}, car ${index + 1}, ${formatDelta(earns).replace('+', 'earns ')}`;
  }
}

export const session = new Session();

export const useGame = (): Snapshot => useSyncExternalStore(session.subscribe, session.get);
