import { REQUEST_TUNING } from '../content/requests';
import { SPECIALTIES, SPECIALTY_LEVEL } from '../content/specialties';
import type { ReactNode } from 'react';
import { CAR, CARS, PAIR_RULES, SECRET_EFFECT, SECRET_PAIRS } from '../content/cars';
import { STAMPS } from '../content/stamps';
import { TUNING } from '../content/tuning';
import { slotCost } from '../core/economy';
import { formatCost, formatDelta, formatPercent, formatRate } from '../core/format';
import { isFull, isUnlocked, ownedCount, previewStore, priceOf } from '../core/game';
import { Decorate } from './Decorate';
import { carName, Finds } from './Finds';
import { BookIcon, BrushIcon, BuildIcon, GiftIcon, CoinIcon, LockIcon, StorageIcon, TypeTag, UndoIcon, WholeIcon } from './icons';
import { Journey, Stamps } from './Journey';
import { session, TOUCH, useGame, type NotebookPage, type Panel } from './session';

function Build() {
  const { game, ui } = useGame();
  const open = CARS.filter((c) => isUnlocked(game, c.kind));
  const soon = CARS.filter((c) => !isUnlocked(game, c.kind)).slice(0, 2);
  const slot = slotCost(game.slots);
  const full = isFull(game);
  return (
    <div className="cards" data-testid="build">
      {game.slots < TUNING.maxSlots ? (
        <div className={`card slot-card ${isFull(game) ? 'wanted' : ''}`}>
          <div className="slot-art" aria-hidden="true">+</div>
          <h3>Extra slot</h3>
          <p className="own">{full ? `${game.slots} in use` : `Fill ${game.slots - game.train.length === 1 ? 'the empty one' : `${game.slots - game.train.length} empty ones`} first`}</p>
          <button className="buy" disabled={game.coins < slot || !full} onClick={() => session.dispatch({ type: 'buySlot' })} aria-label={`Buy an extra slot, ${formatCost(slot)} coins`}>
            <span className="num"><CoinIcon size={13} />{formatCost(slot)}</span>
          </button>
        </div>
      ) : (
        <div className="card slot-card">
          <div className="slot-art num" aria-hidden="true">{game.slots}</div>
          <h3>Slots</h3>
          <p className="own">As long as trains get here</p>
        </div>
      )}
      {open.map((car) => {
        const price = priceOf(game, car.kind);
        const owned = ownedCount(game, car.kind);
        const affordable = game.coins >= price;
        return (
          <div
            key={car.kind} className={`card ${affordable ? 'ready' : ''} ${owned || !car.base ? '' : 'new'}`} data-kind={car.kind}
            title={car.blurb} onPointerDown={(e) => session.press({ buy: car.kind }, e)}
          >
            <img src={ui.pictures[car.kind]} alt="" draggable={false} />
            <h3>{car.name}</h3>
            <TypeTag type={car.type} />
            <p className="own">{car.base ? `from ${formatRate(car.base)}/s` : 'Protects cargo'}</p>
            <p className={`own ${full ? 'full' : ''}`}>{full ? 'Goes to storage' : owned ? `You have ${owned}` : 'New'}</p>
            <button
              className="buy" disabled={!affordable} aria-label={`Buy ${session.describePrice(car.kind)}`}
              onClick={() => { if (!session.wasDrag()) session.dispatch({ type: 'buy', kind: car.kind }); }}
            >
              <span className="num"><CoinIcon size={13} />{formatCost(price)}</span>
            </button>
          </div>
        );
      })}
      {soon.map((car) => (
        <div key={car.kind} className="card locked">
          <img src={ui.pictures[car.kind]} alt="" draggable={false} />
          <h3>{car.name}</h3>
          <TypeTag type={car.type} />
          <p className="own"><LockIcon /> Waiting at stop {car.unlockStop}</p>
        </div>
      ))}
    </div>
  );
}

function Storage() {
  const { game, ui } = useGame();
  if (game.storage.length === 0) {
    return <p className="empty">Nothing in storage. {TOUCH ? 'Hold a car, then drag it' : 'Drag a car'} down here to take it off the train. It keeps its level, and moving it is always free.</p>;
  }
  return (
    <div className="cards" data-testid="storage">
      {game.storage.map((car) => (
        <div key={car.id} className={`card ready ${ui.selected === car.id ? 'picked' : ''}`} data-stored={car.id} onPointerDown={(e) => session.press({ id: car.id }, e)}>
          <img src={ui.pictures[car.kind]} alt="" draggable={false} />
          <h3>{carName(car)}</h3>
          <TypeTag type={CAR[car.kind].type} />
          <p className="own">Level {car.level}</p>
          <button className="plain" onClick={() => { if (!session.wasDrag()) session.select(car.id); }}>Look closer</button>
        </div>
      ))}
    </div>
  );
}

const PAGES: { id: NotebookPage; name: string }[] = [{ id: 'notes', name: 'Notes' }, { id: 'specialties', name: 'Specialties' }, { id: 'journey', name: 'Journey' }, { id: 'stamps', name: 'Stamps' }];

function Notebook() {
  const { game, ui } = useGame();
  return (
    <div className="book">
      <div className="pages" role="group" aria-label="Notebook pages">
        {PAGES.map((p) => <button key={p.id} className="plain" aria-pressed={ui.page === p.id} onClick={() => session.setUi({ page: p.id })}>{p.name}{p.id === 'stamps' && ` ${game.stamps.length}/${STAMPS.length}`}</button>)}
      </div>
      {ui.page === 'notes' && <Notes />}
      {ui.page === 'specialties' && <Trades />}
      {ui.page === 'journey' && <Journey />}
      {ui.page === 'stamps' && <Stamps />}
    </div>
  );
}

/** Every specialty, so a train can be planned before its cars are ready. */
function Trades() {
  return (
    <ul className="trades" tabIndex={0} aria-label="Specialties" data-testid="trades">
      {CARS.filter((c) => SPECIALTIES[c.kind]).map((c) => (
        <li key={c.kind}>
          <h3>{c.name} <TypeTag type={c.type} /></h3>
          {SPECIALTIES[c.kind]?.map((s) => <p key={s.id}><b>{s.name}.</b> {s.text}</p>)}
        </li>
      ))}
    </ul>
  );
}

function Notes() {
  const { game } = useGame();
  return (
    <div className="notebook" data-testid="notebook">
      <section>
        <h3>Good and bad neighbors</h3>
        <ul>
          {PAIR_RULES.map((r) => (
            <li key={r.flavor} className={r.effect > 0 ? 'good' : 'bad'}>
              <TypeTag type={r.types[0]} /><span>+</span><TypeTag type={r.types[1]} />
              <b className="num">{formatPercent(r.effect)}</b><em>{r.flavor}</em>
            </li>
          ))}
        </ul>
        <p>Both cars get the effect. A car can gain from each side. Two of the same car do nothing for each other.</p>
      </section>
      <section>
        <h3>Secret pairs <small>{game.pairsFound.length} of {SECRET_PAIRS.length} found</small></h3>
        <ul>
          {SECRET_PAIRS.map((p) => {
            const found = game.pairsFound.includes(p.id);
            return (
              <li key={p.id} className="secret">
                <b>{found ? p.name : '???'}</b>
                <em>{found ? `${CAR[p.cars[0]].name} + ${CAR[p.cars[1]].name}, ${formatPercent(SECRET_EFFECT)} each` : p.hint}</em>
              </li>
            );
          })}
        </ul>
        <p>One secret pair per car at a time.</p>
      </section>
      <section>
        <h3>Specialties</h3>
        <p>At level {SPECIALTY_LEVEL} a car picks one of two. Switch for free at any stop.</p>
        <h3>Requests</h3>
        <p>From stop {REQUEST_TUNING.fromStop}, two routes have requests your cars can manage. Weigh the pay against what rearranging costs you.</p>
      </section>
      <section>
        <h3>Variety</h3>
        <p>Every different kind of car after the first adds {formatPercent(TUNING.varietyPerType)} to the whole train. Guard Cars don’t count.</p>
        <h3>{TOUCH ? 'Touch' : 'Keys'}</h3>
        {TOUCH ? <p>Swipe to look along the train. Hold a car, then move it. Pull a card up from Build to choose its place. Pinch to zoom.</p> : <p className="keys"><kbd>←</kbd><kbd>→</kbd> pick a car · <kbd>Shift</kbd>+<kbd>←</kbd><kbd>→</kbd> move it · <kbd>U</kbd> upgrade · <kbd>Ctrl</kbd>+<kbd>Z</kbd> undo · <kbd>Space</kbd> routes · <kbd>A</kbd> whole train</p>}
      </section>
    </div>
  );
}

const TABS: { id: Panel; name: string; icon: ReactNode }[] = [
  { id: 'build', name: 'Build', icon: <BuildIcon /> },
  { id: 'storage', name: 'Storage', icon: <StorageIcon /> },
  { id: 'decorate', name: 'Decorate', icon: <BrushIcon /> },
  { id: 'finds', name: 'Finds', icon: <GiftIcon /> },
  { id: 'notebook', name: 'Notebook', icon: <BookIcon /> },
];

export function Tray() {
  const { game, ui } = useGame();
  const { drag } = ui;
  if (ui.routes && !game.trip && !drag) return null;
  const fromTrain = drag !== null && 'id' in drag.source && game.train.some((c) => c.id === drag.car.id);
  return (
    <>
      {drag && <div className={`drop-area ${drag.over === null ? 'over' : ''}`} data-testid="drop-area">
        {fromTrain ? `Drop here to put it in storage (${formatDelta(previewStore(game, drag.car.id))})` : 'Drop here to cancel'}
      </div>}
    {/* Hidden rather than removed: a phone stops following a finger when the thing it pressed goes away. */}
    <footer className={`tray ${ui.selected === null || ui.panel === 'decorate' ? '' : 'beside'} ${drag ? 'away' : ''}`}>
      {ui.panel && (
        <div className="tray-panel panel" role="region" aria-label={TABS.find((t) => t.id === ui.panel)?.name}>
          {ui.panel === 'build' && <Build />}
          {ui.panel === 'storage' && <Storage />}
          {ui.panel === 'decorate' && <Decorate />}
          {ui.panel === 'finds' && <Finds />}
          {ui.panel === 'notebook' && <Notebook />}
        </div>
      )}
      <nav className="tabs">
        {TABS.map((tab, i) => (
          <button key={tab.id} className="tab panel" aria-pressed={ui.panel === tab.id} onClick={() => session.togglePanel(tab.id)}>
            {tab.icon}{tab.name}
            {tab.id === 'storage' && game.storage.length > 0 && <span className="count num">{game.storage.length}</span>}
            <kbd>{i + 1}</kbd>
          </button>
        ))}
        <span className="gap" />
        <button className="tab panel tool undo" disabled={game.history.length === 0} title="Takes back moves, swaps, and decorating. Purchases stay." onClick={() => session.undo()}><UndoIcon /><span>Undo</span></button>
        <button className="tab panel square zoom" aria-label="Zoom out" onClick={() => session.zoomBy(0.8)}>−</button>
        <button className="tab panel square zoom" aria-label="Zoom in" onClick={() => session.zoomBy(1.25)}>+</button>
        <button className="tab panel tool whole" aria-pressed={ui.showingAll} onClick={() => session.toggleAll()}><WholeIcon /><span>Whole train</span></button>
      </nav>
    </footer>
    </>
  );
}
