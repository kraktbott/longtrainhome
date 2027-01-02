import { ENCOUNTER, ROUTE, SCENERY } from '../content/routes';
import { charmBoost, totalCharm } from '../core/finds';
import { formatDelta, formatNumber, formatPercent, formatRate } from '../core/format';
import { canStartTrip, cargoNow, nextUnlock, reportOf, requestMet, lineup, requestNow, requestPay, scout, tripLength } from '../core/game';
import { forecast } from '../core/encounter';
import { CharmIcon, CoinIcon, GearIcon, RouteIcon } from './icons';
import { ForecastTag } from './Routes';
import { session, useGame } from './session';

function clock(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** What the next town asked for, and whether the train shows it, even mid-drag. */
function Ask() {
  const { game } = useGame();
  const wish = requestNow(game);
  if (!wish) return null;
  const train = session.shownTrain();
  const met = requestMet(train, wish.spec.id);
  const pay = requestPay(game, wish.spec.id, game.trip?.route.kind ?? 'gentle');
  return (
    <small className={`ask ${met ? 'met' : ''}`} data-testid="ask" title={`${wish.spec.name}: they would like ${wish.spec.wish}. Up to ${formatNumber(pay)} for the whole trip.`}>
      <i aria-hidden="true">{met ? '✓' : '○'}</i> {wish.spec.short}{met ? <span className="visually-hidden">, ready</span> : <em className="num">{wish.spec.status(lineup(train))}</em>} <b className="num">+{formatNumber(wish.coins > 0 ? wish.coins : pay)}</b>
    </small>
  );
}

function Trip() {
  const { game, ui } = useGame();
  const next = nextUnlock(game);
  const nextStop = game.stops + 1;
  const length = tripLength(game);
  const lasts = `${length / 60} ${length === 60 ? 'minute' : 'minutes'}`;
  if (game.trip) {
    const { route, elapsed, encounter } = game.trip;
    const done = elapsed / length;
    const left = clock(length - elapsed);
    const ahead = encounter ? null : scout(game, route);
    return (
      <div className="trip panel" data-testid="trip">
        <span>Stop {nextStop} in <b className="num">{left}</b> <em>{ROUTE[route.kind].name}, {SCENERY.find((s) => s.id === route.scenery)?.name}</em></span>
        <div className={`line ${route.encounter ? 'halfway' : ''}`} role="progressbar" aria-label={`Trip to stop ${nextStop}`} aria-valuenow={Math.round(done * 100)}>
          <i style={{ width: `${done * 100}%` }} />
        </div>
        {ahead
          ? <small>{ENCOUNTER[ahead.kind].name} ahead <ForecastTag value={forecast(ahead)} /></small>
          : <small>{next?.unlockStop === nextStop ? `The ${next.name} is waiting there` : `Cargo pays ${formatNumber(cargoNow(game))}${encounter && !encounter.won ? ' after losses' : ''}`}</small>}
        <Ask />
      </div>
    );
  }
  if (!canStartTrip(game)) return null;
  return (
    <button className={`trip trip-ready ${ui.routes ? 'open' : ''}`} data-testid="choose-route" aria-expanded={ui.routes} onClick={() => session.toggleRoutes()}>
      <b><RouteIcon /> Choose a route</b>
      <small>{next?.unlockStop === nextStop ? `${lasts} to stop ${nextStop} and the ${next.name}` : `${lasts} to stop ${nextStop}`}</small>
    </button>
  );
}

export function TopBar() {
  const { game, ui } = useGame();
  const report = reportOf(game);
  const charm = totalCharm(game);
  const neighbors = report.totalWithoutNeighbors > 0 ? report.total / report.totalWithoutNeighbors - 1 : 0;
  return (
    <header className="top">
      <div className="purse panel" tabIndex={0} aria-describedby="rate-why">
        {game.trainName && <p className="train-name">{game.trainName}</p>}
        <div className="coins"><CoinIcon size={24} /><b className="num" data-testid="coins">{formatNumber(game.coins)}</b></div>
        <div className="rate">
          <span className="num" data-testid="rate">{formatRate(report.total)}/s</span>
          {ui.rateChange && (
            <span key={ui.rateChange.key} className={`rate-change num ${ui.rateChange.delta > 0 ? 'good' : 'bad'}`} role="status">
              {formatDelta(ui.rateChange.delta)}
            </span>
          )}
        </div>
        {game.stops > 0 && <div className="charm-line" data-testid="charm"><CharmIcon /> <span className="num">{charm}</span> charm</div>}
        <div className="why" id="rate-why" role="tooltip">
          <h3>Where {formatRate(report.total)}/s comes from</h3>
          <table className="breakdown">
            <tbody>
              <tr><th>Cars on their own</th><td>{formatRate(report.totalWithoutNeighbors / report.variety)}/s</td></tr>
              <tr className={neighbors >= 0 ? 'good' : 'bad'}><th>Neighbors</th><td>{formatPercent(neighbors)}</td></tr>
              <tr><th>Variety<small>{report.earningTypes} {report.earningTypes === 1 ? 'kind' : 'kinds'} of car. Each new kind adds 8%.</small></th><td>×{report.variety.toFixed(2)}</td></tr>
            </tbody>
          </table>
          {game.stops > 0 && <p className="note">Charm makes rare finds {charmBoost(charm).toFixed(2)}× as likely. Earn it in Decorate.</p>}
        </div>
      </div>
      <Trip />
      <button className="round panel" aria-label="Settings" aria-expanded={ui.settings} onClick={() => session.setUi({ settings: !ui.settings })}><GearIcon /></button>
    </header>
  );
}
