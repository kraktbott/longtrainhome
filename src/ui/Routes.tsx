import { ENCOUNTER, ENCOUNTER_TUNING, ROUTE, SCENERY, type EncounterKind } from '../content/routes';
import { forecast, type Forecast } from '../core/encounter';
import { formatNumber } from '../core/format';
import { cargoOn, nextUnlock, oddsOn, scout, tripLength, type RouteCard } from '../core/game';
import { PlaceArt } from './findArt';
import { CloseIcon, CoinIcon } from './icons';
import { session, useGame } from './session';

const FORECAST: Record<Forecast, string> = { safe: 'Safe', risky: 'Risky', loss: 'Likely loss' };

export const ForecastTag = ({ value }: { value: Forecast }) => <span className={`forecast ${value}`}>{FORECAST[value]}</span>;

export const percent = (share: number): string => `${(share * 100).toFixed(share < 0.1 ? 1 : 0)}%`;

const REWARD: Record<EncounterKind, string> = {
  bandits: 'Hold them off for +50% cargo', storm: 'Hold firm for an uncommon find or better', moths: 'Charm them for a bonus decoration',
};

function Card({ route, index }: { route: RouteCard; index: number }) {
  const { game } = useGame();
  const spec = ROUTE[route.kind];
  const met = scout(game, route);
  const odds = oddsOn(game, route.kind);
  const cargo = cargoOn(game, route.kind);
  const won = met?.won && met.kind === 'bandits' ? 1 + ENCOUNTER_TUNING.banditBonus : 1;
  return (
    <article
      className={`route ${route.kind}`} data-testid="route" data-kind={route.kind}
      onPointerEnter={() => session.setUi({ scouting: index })} onPointerLeave={() => session.setUi({ scouting: null })}
      onFocus={() => session.setUi({ scouting: index })} onBlur={() => session.setUi({ scouting: null })}
    >
      <PlaceArt id={route.scenery} />
      <h3>{SCENERY.find((s) => s.id === route.scenery)?.name}</h3>
      <p className="route-kind">{spec.name}{met ? <ForecastTag value={forecast(met)} /> : <span className="forecast safe">No danger</span>}</p>
      <p className="what">{met
        ? <><b>{ENCOUNTER[met.kind].name}</b> go for {ENCOUNTER[met.kind].targets}. {REWARD[met.kind]}.</>
        : 'A quiet ride with nothing to worry about.'}</p>
      {met && (
        <div className="balance" title={`Your guards give ${formatNumber(met.defense)} of the ${formatNumber(met.danger)} needed`}>
          <div className="line"><i style={{ width: `${Math.min(1, met.defense / met.danger) * 100}%` }} /></div>
          <small className="num">Guards {formatNumber(met.defense)} of {formatNumber(met.danger)} needed</small>
        </div>
      )}
      <dl>
        <div><dt>Cargo</dt><dd className="num"><CoinIcon size={13} /> {formatNumber(cargo * (met ? won - met.lost : 1))}{met && met.lost > 0 && <small className="bad"> −{percent(met.lost)}</small>}</dd></div>
        <div><dt>Rare find</dt><dd className="num">{percent(odds.rare)}</dd></div>
        <div><dt>Legendary</dt><dd className="num">{percent(odds.legendary)}</dd></div>
      </dl>
      <button className="buy" data-testid="set-off" onClick={() => session.dispatch({ type: 'startTrip', route: index })}>Set off</button>
    </article>
  );
}

export function Routes() {
  const { game, ui } = useGame();
  if (!ui.routes || game.trip || ui.drag) return null;
  const next = nextUnlock(game);
  const minutes = tripLength(game) / 60;
  return (
    <section className="routes panel" role="dialog" aria-label="Choose a route" data-testid="routes">
      <header>
        <div>
          <h2>Where to next?</h2>
          <p className="note">
            {minutes} {minutes === 1 ? 'minute' : 'minutes'} to stop {game.stops + 1}.
            {next?.unlockStop === game.stops + 1 ? ` The ${next.name} is waiting there.` : ' Every stop brings cargo and a find.'}
          </p>
        </div>
        <button className="plain" disabled={game.rerolled} onClick={() => session.dispatch({ type: 'reroll' })}>{game.rerolled ? 'Already shuffled' : 'Shuffle once'}</button>
        <button className="close" aria-label="Close" onClick={() => session.setUi({ routes: false, scouting: null })}><CloseIcon /></button>
      </header>
      <div className="route-cards">{game.routes.map((route, i) => <Card key={`${i}-${route.scenery}-${route.encounter ?? ''}`} route={route} index={i} />)}</div>
    </section>
  );
}
