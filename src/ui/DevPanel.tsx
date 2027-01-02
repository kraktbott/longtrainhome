import { useState } from 'react';
import { CARS, type CarKind } from '../content/cars';
import { FINDS } from '../content/finds';
import type { EncounterKind } from '../content/routes';
import { TUNING } from '../content/tuning';
import type { Look } from '../core/finds';
import { act, applyAway, arrive, deal, newGame, type GameState } from '../core/game';
import { session, useGame } from './session';

/** A ready-made train for trying the puzzle, or for screenshots. */
export function preset(kinds: readonly CarKind[], stops: number, slots: number, coins: number, level: number | Record<string, number>): GameState {
  let state: GameState = { ...newGame(Date.now()), stops, slots, coins: 1e30, routes: [] };
  for (const kind of kinds) state = act(state, { type: 'buy', kind }).state;
  const raise = (c: GameState['train'][number]) => ({ ...c, level: typeof level === 'number' ? level : (level[c.kind] ?? 1) });
  state = { ...state, coins, train: state.train.map(raise), storage: state.storage.map(raise) };
  return { ...state, routes: deal(stops, 7, state).routes };
}

const earning = CARS.filter((c) => c.base > 0).map((c) => c.kind);

export const PRESETS: Record<string, () => GameState> = {
  'Sixty cars': () => {
    const game = preset([...earning, ...earning], 30, 20, 120_000_000, 40);
    return { ...game, slots: 60, train: [0, 1, 2].flatMap((n) => game.train.map((c) => ({ ...c, id: c.id + n * 100 }))).slice(0, 60), nextId: 1000 };
  },
  'Five cars': () => preset(['greenhouse', 'tea', 'library', 'sleeper', 'bakery'], 4, 6, 25_000, 12),
  'All ten, to arrange': () => preset(CARS.map((c) => c.kind), 22, 10, 2_000_000, { tea: 72, sleeper: 68, greenhouse: 63, bakery: 62, library: 50, music: 44, workshop: 36, aquarium: 28, observatory: 12, guard: 1 }),
  'Twenty slots': () => preset([...earning, 'guard', ...earning, 'bakery', 'library'], 30, 20, 120_000_000, { tea: 92, sleeper: 90, greenhouse: 86, bakery: 83, library: 73, music: 67, workshop: 60, aquarium: 55, observatory: 45, guard: 1 }),
  'Ten for a trip': () => preset(['tea', 'greenhouse', 'guard', 'library', 'sleeper', 'aquarium', 'observatory', 'music', 'workshop', 'bakery'], 16, 10, 2_000_000, { tea: 50, sleeper: 48, greenhouse: 45, bakery: 40, library: 36, music: 30, workshop: 25, aquarium: 16, observatory: 6, guard: 14 }),
  'Dressed up': () => {
    const game = preset(['tea', 'greenhouse', 'library', 'guard', 'aquarium', 'sleeper', 'music', 'bakery', 'workshop', 'observatory'], 22, 10, 2_000_000, 30);
    const looks: Look[] = [
      { trim: 'boxes', roof: 'lanterns' }, { paint: 'rose', accent: 'ivory' }, { paint: 'plum', trim: 'copper' }, { accent: 'gold' }, { paint: 'aurora', roof: 'snowglobe' },
      { paint: 'sage', trim: 'boxes' }, { paint: 'honey', roof: 'lanterns', accent: 'coral' }, { paint: 'sky', trim: 'copper' }, { paint: 'apricot' }, { paint: 'aurora', accent: 'gold' },
    ];
    return {
      ...game, train: game.train.map((c, i) => ({ ...c, look: looks[i] ?? {}, painted: true, ...(c.kind === 'guard' ? { trinket: 'owl' as const } : {}) })),
      collection: { ...game.collection, moonlight: true, found: Object.fromEntries(FINDS.map((f) => [f.id, 1])), passengers: ['fox', 'conductor'] },
    };
  },
};

function DevPanel() {
  const { game } = useGame();
  const [open, setOpen] = useState(true);
  const [speed, setSpeed] = useState(1);
  const set = (state: GameState) => session.replaceGame(state);
  if (!open) return <button className="dev-open" onClick={() => setOpen(true)}>Test tools</button>;
  return (
    <div className="dev" data-testid="dev">
      <h3>Test tools <button onClick={() => setOpen(false)}>Hide</button></h3>
      <p>Separate save. Your real train is untouched.</p>
      <div>{Object.entries(PRESETS).map(([name, make]) => <button key={name} onClick={() => set(make())}>{name}</button>)}</div>
      <div>
        <button onClick={() => set({ ...game, coins: game.coins + 1000 })}>+1K coins</button>
        <button onClick={() => set({ ...game, coins: game.coins + 1e6 })}>+1M</button>
        <button onClick={() => set({ ...game, coins: game.coins * 10 })}>×10</button>
        <button onClick={() => set(arrive(game).state)}>+1 stop</button>
        <button onClick={() => set({ ...game, collection: { ...game.collection, stardust: game.collection.stardust + 100, found: Object.fromEntries(FINDS.map((f) => [f.id, 1])) } })}>All finds</button>
        {(['bandits', 'storm', 'moths'] as EncounterKind[]).map((kind) => (
          <button key={kind} onClick={() => set({ ...game, trip: { route: { kind: 'scenic', scenery: 'windmills', encounter: kind, request: null }, elapsed: 88, encounter: null, greeted: 1, served: 0, home: [] } })}>Meet {kind}</button>
        ))}
        <button onClick={() => set({ ...game, trip: { route: { kind: 'gentle', scenery: 'orchard', encounter: null, request: null }, elapsed: 32, encounter: null, greeted: 0, served: 0, home: [] }, stops: Math.max(4, game.stops) })}>Someone waves</button>
        <button onClick={() => set({ ...game, stops: 30, trip: null, goalReached: false, coins: TUNING.regionGoalCoins })}>Reach the gate</button>
        <button onClick={() => set({ ...game, trip: null, routes: deal(8, 7, game).routes.map((r, i) => ({ ...r, request: i === 0 ? 'parade' : null })) })}>Ask for a parade</button>
        <button onClick={() => { session.scene.clock += 90; }}>Later in the day</button>
        <button onClick={() => set({ ...game, slots: Math.min(TUNING.maxSlots, game.slots + 1) })}>+1 slot</button>
      </div>
      <div>
        {[1, 10, 60, 120].map((n) => <button key={n} aria-pressed={speed === n} onClick={() => { session.speed = n; setSpeed(n); }}>{n}× speed</button>)}
        <button onClick={() => {
          const away = applyAway({ ...game, lastSeen: Date.now() - 8 * 3_600_000 }, Date.now());
          set(away.state);
          session.setUi({ away });
        }}>Away 8 hours</button>
      </div>
    </div>
  );
}

export default DevPanel;
