import { useEffect } from 'react';
import { CAR } from '../content/cars';
import { FIND, RARITY_NAME } from '../content/finds';
import { ENCOUNTER } from '../content/routes';
import { formatNumber } from '../core/format';
import { tripLength, type GameState } from '../core/game';
import type { FindResult } from '../core/finds';
import { FindArt } from './findArt';
import { CloseIcon, CoinIcon } from './icons';
import { percent } from './Routes';
import { session, useGame } from './session';

const outcome = (r: FindResult): string => {
  if (r.outcome === 'rank') return `Now rank ${r.amount}, for +${r.amount * 10}%`;
  if (r.outcome === 'stardust') return `You already have it, so it became ${r.amount} stardust`;
  return FIND[r.id].effect;
};

function open(r: FindResult): void {
  const { kind } = FIND[r.id];
  const wear = r.outcome === 'new' && (kind === 'roof' || kind === 'trim' || kind === 'paint' || kind === 'skin');
  session.setUi({ arrival: null, find: r.id });
  session.openPanel(wear ? 'decorate' : 'finds');
}

function Found({ result, gift = false }: { result: FindResult; gift?: boolean }) {
  const find = FIND[result.id];
  const wear = find.kind !== 'trinket' && find.kind !== 'passenger';
  return (
    <div className={`found ${find.rarity}`}>
      <FindArt id={find.id} size={gift ? 44 : 68} />
      <div>
        <small className="rarity">{gift ? 'A gift from the moths' : `${result.outcome === 'new' ? 'New find' : 'Found again'} · ${RARITY_NAME[find.rarity]}`}</small>
        <strong>{find.name}</strong>
        <span>{outcome(result)}</span>
      </div>
      {result.outcome !== 'stardust' && <button className="plain" onClick={() => open(result)}>{wear ? 'Try it on' : 'Look'}</button>}
    </div>
  );
}

/** What the stop brought. It floats above the landscape and leaves by itself. */
export function Arrival() {
  const { ui } = useGame();
  const { arrival } = ui;
  const legendary = arrival && FIND[arrival.find.id].rarity === 'legendary';
  useEffect(() => {
    if (!arrival) return undefined;
    const timer = setTimeout(() => session.setUi({ arrival: null }), legendary ? 25_000 : 14_000);
    return () => clearTimeout(timer);
  }, [arrival, legendary]);
  if (!arrival || ui.drag) return null;
  const { encounter: met } = arrival;
  return (
    <section className={`arrival panel ${legendary ? 'legendary' : ''}`} role="status" data-testid="arrival">
      <button className="close" aria-label="Close" onClick={() => session.setUi({ arrival: null })}><CloseIcon /></button>
      <h2>Stop {arrival.stop}</h2>
      <p className="cargo"><CoinIcon size={18} /> <b className="num">{formatNumber(arrival.cargo)}</b> from cargo
        {met && <small className={met.won ? 'good' : 'bad'}> {met.won ? (met.kind === 'bandits' ? 'with a 50% tip' : 'kept safe') : `after losing ${percent(met.lost)}`}</small>}
      </p>
      <Found result={arrival.find} />
      {arrival.bonus && <Found result={arrival.bonus} gift />}
      {arrival.unlocked.length > 0 && <p className="unlocked">The <b>{arrival.unlocked.map((k) => CAR[k].name).join(' and ')}</b> is now for sale.</p>}
    </section>
  );
}

/** Encounters play out over this many seconds of the trip. */
const ENCOUNTER_SECONDS = 20;

export const playing = (game: GameState) => {
  const { trip } = game;
  return trip?.encounter && trip.elapsed - tripLength(game) / 2 < ENCOUNTER_SECONDS ? trip.encounter : null;
};

export function EncounterBanner() {
  const { game, ui } = useGame();
  const met = playing(game);
  if (!met || !game.trip || ui.drag) return null;
  const spec = ENCOUNTER[met.kind];
  const into = game.trip.elapsed - tripLength(game) / 2;
  const settled = into > ENCOUNTER_SECONDS * 0.6;
  return (
    <div className={`encounter ${settled ? (met.won ? 'won' : 'lost') : ''}`} role="status" data-testid="encounter">
      <b>{spec.name}</b>
      <span>{settled ? (met.won ? spec.won : spec.lost) : `${spec.who} ${spec.plan} ${spec.targets}.`}</span>
      {!settled && <small className="num">Your guards give {formatNumber(met.defense)} of the {formatNumber(met.danger)} needed.</small>}
      {settled && <small>{met.won ? `You get ${spec.reward}.` : `${percent(met.lost)} of the cargo is gone. ${met.defense > 0 ? 'Stronger or closer guards would help.' : 'A Guard Car would help.'}`}</small>}
    </div>
  );
}
