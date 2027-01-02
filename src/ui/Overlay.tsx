import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { CAR } from '../content/cars';
import { formatDelta, formatPercent } from '../core/format';
import { canSpecialize, reportOf, scout, waving } from '../core/game';
import { CAR_HEIGHT, CAR_WIDTH, PITCH } from '../render/cars';
import { slotX } from '../render/scene';
import { Breakdown } from './Breakdown';
import { carName } from './Finds';
import { StarIcon, WaveIcon } from './icons';
import { playing, session, useGame } from './session';

/** Keeps its children over a point in the scene. `at` runs every frame. */
function Pin({ at, className = '', children }: { at: () => { x: number; y: number } | null; className?: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const latest = useRef(at);
  useLayoutEffect(() => { latest.current = at; });
  useLayoutEffect(() => {
    const place = () => {
      const point = latest.current();
      const el = ref.current;
      if (!el) return;
      el.style.visibility = point ? 'visible' : 'hidden';
      if (point) el.style.transform = `translate(${point.x.toFixed(1)}px, ${point.y.toFixed(1)}px)`;
    };
    place();
    return session.pin(place);
  }, []);
  return <div ref={ref} className={`pin ${className}`}>{children}</div>;
}

const between = (a: number, b: number, lift: number) => () => {
  const p = session.scene.carPosition(a);
  const q = session.scene.carPosition(b);
  return p && q ? { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 - lift * session.scene.zoom } : null;
};

/** What dropping the car in each slot would do to total earnings. */
function DropLabels() {
  const { ui } = useGame();
  const { drag } = ui;
  if (!drag) return null;
  const crowded = PITCH * session.scene.zoom < 84;
  return drag.placements.map((p) => {
    const over = drag.over === p.index;
    const tone = Math.abs(p.delta) < 0.05 ? 'flat' : p.delta > 0 ? 'up' : 'down';
    const row = crowded ? (over ? 54 : p.index % 2 === 1 ? 24 : 0) : over ? 36 : 0;
    const text = crowded && !over ? formatDelta(p.delta).replace('/s', '') : `${tone === 'up' ? '▲ ' : tone === 'down' ? '▼ ' : ''}${formatDelta(p.delta)}`;
    return (
      <Pin key={p.index} at={() => { const s = session.scene.toScreen(slotX(p.index), -152); return { x: s.x, y: s.y - row }; }} className={over ? 'front' : ''}>
        <div className={`drop-label num ${tone} ${over ? 'over' : ''} ${crowded ? 'small' : ''}`} data-testid="drop-label" data-index={p.index}>
          {text}
          {over && !p.replaces && <small>for the whole train</small>}
          {over && p.replaces && <small>swaps with {CAR[p.replaces.kind].name}, level {p.replaces.level}</small>}
        </div>
      </Pin>
    );
  });
}

function LinkLabels() {
  const { game, ui } = useGame();
  const train = session.shownTrain();
  const tight = session.scene.zoom < 0.55;
  // Zoomed this far out the numbers would run together, so only the sign is left.
  const tiny = session.scene.zoom < 0.38;
  return reportOf(game, train).links.map((link, i) => {
    const a = train[i];
    const b = train[i + 1];
    if (!a || !b || link.kind === 'none') return null;
    const flash = ui.flashes.find((f) => (f.a === a.id && f.b === b.id) || (f.a === b.id && f.b === a.id));
    return (
      <Pin key={`${a.id}-${b.id}`} at={between(a.id, b.id, flash ? 128 : 108)}>
        <div className={`link-label num ${link.kind} ${flash ? 'fresh' : tight ? 'tight' : ''}`} data-testid="link">
          {flash && <em>{flash.text}</em>}{tiny && !flash ? <><span aria-hidden="true">{link.effect > 0 ? '+' : '−'}</span><span className="visually-hidden">{formatPercent(link.effect)}</span></> : formatPercent(link.effect)}{flash && <small> each</small>}
        </div>
      </Pin>
    );
  });
}

function Cars() {
  const { game, ui } = useGame();
  const { zoom } = session.scene;
  // Cars an encounter is going for, or would go for on the route being looked at.
  const route = ui.scouting === null ? undefined : game.routes[ui.scouting];
  const met = (route && ui.routes ? scout(game, route) : null) ?? playing(game);
  const size = { width: CAR_WIDTH * zoom, height: CAR_HEIGHT * zoom, marginLeft: (-CAR_WIDTH * zoom) / 2, marginTop: -CAR_HEIGHT * zoom };
  return game.train.map((car, i) => (
    <Pin key={car.id} at={() => session.scene.carPosition(car.id)}>
      <button
        className={`car-hit ${met?.targets.includes(car.id) ? `target ${met.won ? 'safe' : ''}` : ''}`} style={size} aria-label={session.describeCar(car, i)} aria-pressed={ui.selected === car.id}
        data-testid="car" data-kind={car.kind} data-id={car.id}
        onPointerDown={(e) => session.press({ id: car.id }, e)}
        onPointerEnter={(e) => { if (e.pointerType === 'mouse') session.setUi({ hovered: car.id }); }}
        onPointerLeave={() => { if (session.ui.hovered === car.id) session.setUi({ hovered: null }); }}
        onClick={() => { if (!session.wasDrag()) session.select(ui.selected === car.id ? null : car.id); }}
      />
    </Pin>
  ));
}

function Tooltip() {
  const { game, ui } = useGame();
  const car = game.train.find((c) => c.id === ui.hovered);
  if (!car || ui.drag || ui.arrival || ui.selected === car.id) return null;
  return (
    <Pin
      className="front"
      at={() => {
        const p = session.scene.carPosition(car.id);
        return p && { x: Math.max(142, Math.min(window.innerWidth - 142, p.x)), y: p.y - 126 * session.scene.zoom };
      }}
    >
      <div className="tooltip" role="tooltip">
        <h3>{carName(car)}</h3>
        <Breakdown game={game} car={car} />
        <small>Click for upgrades, or drag to move</small>
      </div>
    </Pin>
  );
}

function EmptySlots() {
  const { game, ui } = useGame();
  if (ui.drag) return null;
  const { zoom } = session.scene;
  return Array.from({ length: game.slots - game.train.length }, (_, n) => {
    const index = game.train.length + n;
    return (
      <Pin key={index} at={() => session.scene.toScreen(slotX(index), 0)}>
        <button
          className={`slot-hit ${n === 0 && game.train.length === 0 ? 'glow' : ''}`} aria-label={`Empty slot ${index + 1}. Open Build`}
          style={{ width: 112 * zoom, height: 62 * zoom, marginLeft: -56 * zoom, marginTop: -92 * zoom }}
          onClick={() => session.setUi({ panel: 'build' })}
        />
      </Pin>
    );
  });
}

/** Cars with a specialty to choose. It can wait forever. */
function Choosers() {
  const { game, ui } = useGame();
  if (ui.drag || ui.routes) return null;
  return game.train.filter((c) => canSpecialize(c) && c.id !== ui.selected).map((car) => (
    <Pin
      key={car.id} className="front" at={() => {
        const p = session.scene.carPosition(car.id);
        return p && { x: p.x, y: p.y - 92 * session.scene.zoom };
      }}
    >
      <div className="wave-holder">
        <button className="chooser" data-testid="chooser" aria-label={`${carName(car)} can choose a specialty`} onClick={() => session.select(car.id)}><StarIcon /></button>
      </div>
    </Pin>
  ));
}

/** Someone aboard would like a word. They wait as long as the trip lasts. */
function Waver() {
  const { game, ui } = useGame();
  const wave = waving(game);
  if (!wave || ui.drag || ui.routes) return null;
  return (
    <Pin
      className="front" at={() => {
        const p = session.scene.carPosition(wave.car.id);
        return p && { x: Math.max(30, Math.min(window.innerWidth - 30, p.x)), y: p.y - 104 * session.scene.zoom - (canSpecialize(wave.car) ? 30 : 0) };
      }}
    >
      <div className="wave-holder">
        <button className="wave panel" data-testid="wave" aria-label={`A passenger in ${carName(wave.car)} is waving`} onClick={() => session.dispatch({ type: 'greet' })}><WaveIcon /></button>
      </div>
    </Pin>
  );
}

/** Says how much of the train is out of view, and takes you there. */
function MoreCars() {
  const { ui } = useGame();
  const { back, front } = session.scene.hidden();
  const show = (count: number, side: 'back' | 'front') => count > 0 && !ui.drag && (
    <button
      className={`more panel num ${side} ${ui.panel || ui.selected !== null ? 'lifted' : ''}`} aria-label={`${count} more ${count === 1 ? 'car' : 'cars'} toward the ${side}`}
      onClick={() => session.scene.panBy((side === 'back' ? 1 : -1) * window.innerWidth * 0.55)}
    >{side === 'back' ? `‹ ${count} more` : `${count} more ›`}</button>
  );
  return <>{show(back, 'back')}{ui.selected === null && show(front, 'front')}</>;
}

export const TooltipLayer = () => <div className="overlay above"><Tooltip /></div>;

export function Overlay() {
  return (
    <div className="overlay">
      <EmptySlots />
      <Cars />
      <LinkLabels />
      <DropLabels />
      <MoreCars />
      <Choosers />
      <Waver />
    </div>
  );
}
