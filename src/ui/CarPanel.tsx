import { CAR } from '../content/cars';
import { nextMilestone } from '../core/economy';
import { TUNING } from '../content/tuning';
import { formatCost, formatDelta } from '../core/format';
import { findCar, isFull, previewUpgrade } from '../core/game';
import { Breakdown } from './Breakdown';
import { CloseIcon, CoinIcon, TypeTag } from './icons';
import { session, useGame } from './session';

export function CarPanel() {
  const { game, ui } = useGame();
  const car = ui.selected === null ? null : findCar(game, ui.selected);
  if (!car || ui.drag) return null;
  const spec = CAR[car.kind];
  const index = game.train.findIndex((c) => c.id === car.id);
  const stored = index < 0;
  const goal = nextMilestone(car.level);
  const from = goal - TUNING.levelsPerDoubling;
  return (
    <aside className="car-panel panel" aria-label={spec.name} data-testid="car-panel">
      <button className="close" aria-label="Close" onClick={() => session.select(null)}><CloseIcon /></button>
      <h2>{spec.name}</h2>
      <p className="sub"><TypeTag type={spec.type} /> <span className="num">Level {car.level}</span></p>
      {spec.base > 0 && (
        <div className="milestone">
          <div className="line"><i style={{ width: `${((car.level - from) / TUNING.levelsPerDoubling) * 100}%` }} /></div>
          <small>{goal - car.level} more {goal - car.level === 1 ? 'level' : 'levels'} to double its earnings</small>
        </div>
      )}
      <Breakdown game={game} car={car} />
      <div className="upgrades">
        {([1, 10, 'max'] as const).map((count) => {
          const quote = previewUpgrade(game, car.id, count);
          const name = count === 'max' ? (quote.levels > 0 ? `Max +${quote.levels}` : 'Max') : `+${count}`;
          return (
            <button
              key={count} className="buy" disabled={!quote.affordable}
              aria-label={`Upgrade ${name}, costs ${formatCost(quote.cost)}, ${formatDelta(quote.delta)}`}
              onClick={() => session.dispatch({ type: 'upgrade', id: car.id, count })}
            >
              <b>{name}</b>
              <span className="num"><CoinIcon size={13} />{quote.levels > 0 ? formatCost(quote.cost) : '—'}</span>
              <small className="num">{quote.levels > 0 && spec.base > 0 && !stored ? formatDelta(quote.delta) : ' '}</small>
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
