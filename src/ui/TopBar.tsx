import { trainReport } from '../core/economy';
import { formatDelta, formatNumber, formatPercent, formatRate } from '../core/format';
import { canStartTrip, cargoNow, nextUnlock, tripLength } from '../core/game';
import { CoinIcon, GearIcon } from './icons';
import { session, useGame } from './session';

function clock(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function Trip() {
  const { game } = useGame();
  const next = nextUnlock(game);
  const nextStop = game.stops + 1;
  const length = tripLength(game);
  const lasts = `${length / 60} ${length === 60 ? 'minute' : 'minutes'}`;
  if (game.tripElapsed !== null) {
    const done = game.tripElapsed / length;
    const left = clock(length - game.tripElapsed);
    return (
      <div className="trip panel" data-testid="trip">
        <span>Stop {nextStop} in <b className="num">{left}</b></span>
        <div className="line" role="progressbar" aria-label={`Trip to stop ${nextStop}`} aria-valuenow={Math.round(done * 100)}>
          <i style={{ width: `${done * 100}%` }} />
        </div>
        <small>{next?.unlockStop === nextStop ? `The ${next.name} is waiting there` : `Cargo pays ${formatNumber(cargoNow(game))}`}</small>
      </div>
    );
  }
  if (!canStartTrip(game)) return null;
  return (
    <button className="trip trip-ready" data-testid="set-off" onClick={() => session.dispatch({ type: 'startTrip' })}>
      <b>Set off for stop {nextStop}</b>
      <small>{next?.unlockStop === nextStop ? `${lasts} · unlocks the ${next.name}` : `${lasts} · cargo pays ${formatNumber(cargoNow(game))}`}</small>
    </button>
  );
}

export function TopBar() {
  const { game, ui } = useGame();
  const report = trainReport(game.train);
  const neighbors = report.totalWithoutNeighbors > 0 ? report.total / report.totalWithoutNeighbors - 1 : 0;
  return (
    <header className="top">
      <div className="purse panel" tabIndex={0} aria-describedby="rate-why">
        <div className="coins"><CoinIcon size={24} /><b className="num" data-testid="coins">{formatNumber(game.coins)}</b></div>
        <div className="rate">
          <span className="num" data-testid="rate">{formatRate(report.total)}/s</span>
          {ui.rateChange && (
            <span key={ui.rateChange.key} className={`rate-change num ${ui.rateChange.delta > 0 ? 'good' : 'bad'}`} role="status">
              {formatDelta(ui.rateChange.delta)}
            </span>
          )}
        </div>
        <div className="why" id="rate-why" role="tooltip">
          <h3>Where {formatRate(report.total)}/s comes from</h3>
          <table className="breakdown">
            <tbody>
              <tr><th>Cars on their own</th><td>{formatRate(report.totalWithoutNeighbors / report.variety)}/s</td></tr>
              <tr className={neighbors >= 0 ? 'good' : 'bad'}><th>Neighbors</th><td>{formatPercent(neighbors)}</td></tr>
              <tr><th>Variety<small>{report.earningTypes} {report.earningTypes === 1 ? 'kind' : 'kinds'} of car. Each new kind adds 8%.</small></th><td>×{report.variety.toFixed(2)}</td></tr>
            </tbody>
          </table>
        </div>
      </div>
      <Trip />
      <button className="round panel" aria-label="Settings" aria-expanded={ui.settings} onClick={() => session.setUi({ settings: !ui.settings })}><GearIcon /></button>
    </header>
  );
}
