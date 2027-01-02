import { useMemo, useState } from 'react';
import { CAR } from '../content/cars';
import { FIND, FINDS, type TrinketId } from '../content/finds';
import { SPECIALTIES, SPECIALTY_LEVEL, specialtyOf } from '../content/specialties';
import { nextMilestone } from '../core/economy';
import { trinketFits } from '../core/finds';
import { TUNING } from '../content/tuning';
import { guardPower } from '../core/encounter';
import { formatCost, formatDelta, formatNumber } from '../core/format';
import { findCar, isFull, bestSpecialtySpot, canSpecialize, previewSpecialty, previewUpgrade, type Car } from '../core/game';
import { Breakdown } from './Breakdown';
import { carName } from './Finds';
import { CloseIcon, CoinIcon, TypeTag } from './icons';
import { session, useGame } from './session';

/** Only shown once something fits this car. */
function TrinketPicker({ car }: { car: Car }) {
  const { game } = useGame();
  const fits = FINDS.filter((f) => f.kind === 'trinket' && game.collection.found[f.id] && trinketFits(f.id, car)).map((f) => f.id as TrinketId);
  if (fits.length === 0) return null;
  const choose = (value: string) => {
    const trinket = (value || car.trinket) as TrinketId;
    session.dispatch({ type: 'equip', trinket, id: value ? car.id : null });
  };
  return (
    <label className="pick">Trinket
      <select value={car.trinket ?? ''} onChange={(e) => choose(e.target.value)}>
        <option value="">None</option>
        {fits.map((t) => <option key={t} value={t}>{FIND[t].name}</option>)}
      </select>
    </label>
  );
}

/** What moving the car could make of a specialty. Where to is for the player to find. */
function Elsewhere({ id, specialty, here }: { id: number; specialty: string; here: number }) {
  const { game } = useGame();
  const most = useMemo(() => bestSpecialtySpot(game, id, specialty), [game.train, id, specialty]); // eslint-disable-line
  return most > here + 0.5 ? <em className="num">best spot {formatDelta(most)}</em> : <em>its best spot</em>;
}

/** Two ways a seasoned car can go, each with what it would do right here, right now. */
function Specialties({ car, stored }: { car: Car; stored: boolean }) {
  const { game } = useGame();
  const [open, setOpen] = useState(false);
  const pair = SPECIALTIES[car.kind];
  if (!pair) return null;
  const now = specialtyOf(car.kind, car.specialty);
  if (car.level < SPECIALTY_LEVEL) return <p className="note" title={pair.map((s) => `${s.name}: ${s.text}`).join('\n')}>At level {SPECIALTY_LEVEL}: {pair[0].name} or {pair[1].name}.</p>;
  const choosing = open || !now;
  const here = (id: string) => previewSpecialty(game, car.id, id);
  const other = now && !stored ? pair.find((s) => s !== now) : undefined;
  const better = other ? here(other.id) : 0;
  return (
    <section className="specialties" data-testid="specialties">
      <h3>{now && !choosing ? now.name : now ? 'Change specialty' : 'Choose a specialty'}
        {now && <button className="plain" disabled={!open && game.trip !== null} title={game.trip ? 'You can change it at the next stop' : undefined} onClick={() => setOpen(!open)}>{open ? 'Keep it' : game.trip ? 'Change at a stop' : 'Change'}</button>}
      </h3>
      {now && !choosing && <p className="note">{now.text}{other && better > 0 && <b className="good num"> {other.name} would add {formatDelta(better)} here.</b>}</p>}
      {choosing && (
        <div className="pair">
          {pair.map((s) => (
            <button
              key={s.id} className="option" aria-pressed={s === now} disabled={s === now}
              onClick={() => { session.dispatch({ type: 'specialize', id: car.id, specialty: s.id }); setOpen(false); }}
            >
              <b>{s.name}</b>
              <span>{s.text}</span>
              {!stored && <small className="num">{s === now ? 'Has it now' : `${formatDelta(here(s.id))} here`}</small>}
              {!stored && s !== now && <Elsewhere id={car.id} specialty={s.id} here={here(s.id)} />}
            </button>
          ))}
        </div>
      )}
      {!now && <p className="note">You can switch for free at any stop.</p>}
    </section>
  );
}

export function CarPanel() {
  const { game, ui } = useGame();
  const car = ui.selected === null ? null : findCar(game, ui.selected);
  if (!car || ui.drag || ui.panel === 'decorate') return null;
  const spec = CAR[car.kind];
  const index = game.train.findIndex((c) => c.id === car.id);
  const stored = index < 0;
  const goal = nextMilestone(car.level);
  const from = goal - TUNING.levelsPerDoubling;
  return (
    <aside className="car-panel panel" aria-label={spec.name} data-testid="car-panel">
      <button className="close" aria-label="Close" onClick={() => session.select(null)}><CloseIcon /></button>
      <h2>{carName(car)}</h2>
      <p className="sub"><TypeTag type={spec.type} /> <span className="num">Level {car.level}</span>{car.name && <small>{spec.name}</small>}</p>
      {spec.base > 0 && !canSpecialize(car) && (
        <div className="milestone">
          <div className="line"><i style={{ width: `${((car.level - from) / TUNING.levelsPerDoubling) * 100}%` }} /></div>
          <small>{goal - car.level} more {goal - car.level === 1 ? 'level' : 'levels'} to double its earnings</small>
        </div>
      )}
      <Specialties key={car.id} car={car} stored={stored} />
      <Breakdown game={game} car={car} />
      <TrinketPicker car={car} />
      <div className="upgrades">
        {([1, 10, 'max'] as const).map((count) => {
          const quote = previewUpgrade(game, car.id, count);
          const name = count === 'max' ? (quote.levels > 0 ? `Max +${quote.levels}` : 'Max +0') : `+${count}`;
          return (
            <button
              key={count} className="buy" disabled={!quote.affordable}
              onClick={() => session.dispatch({ type: 'upgrade', id: car.id, count })}
            >
              <b><span className="visually-hidden">Upgrade </span>{name}</b>
              <span className="num"><span className="visually-hidden">, costs </span><CoinIcon size={13} />{formatCost(quote.levels > 0 ? quote.cost : previewUpgrade(game, car.id, 1).cost)}</span>
              <small className="num">{quote.levels > 0 && car.kind === 'guard' ? `+${formatNumber(guardPower(car.level + quote.levels) - guardPower(car.level))}` : quote.levels > 0 && !stored ? formatDelta(quote.delta) : ' '}</small>
            </button>
          );
        })}
      </div>
      {stored ? (
        <button
          className="plain wide" disabled={isFull(game)}
          onClick={() => session.dispatch({ type: 'place', source: { id: car.id }, index: game.train.length })}
        >{isFull(game) ? 'Train is full: drag onto a car to swap' : 'Put at the back of the train'}</button>
      ) : (
        <div className="moves">
          <button className="plain" disabled={index === game.train.length - 1} onClick={() => session.nudge(1)}>← Back</button>
          <button className="plain" onClick={() => session.dispatch({ type: 'store', id: car.id })}>Store</button>
          <button className="plain" disabled={index === 0} onClick={() => session.nudge(-1)}>Forward →</button>
        </div>
      )}
    </aside>
  );
}
