import { CAR } from '../content/cars';
import { FIND, FIND_TUNING, FINDS, RARITY_NAME, type TrinketId } from '../content/finds';
import { aboard, seatsOn, trinketBonus, trinketFits } from '../core/finds';
import { formatPercent } from '../core/format';
import type { Car, GameState } from '../core/game';
import { FindArt } from './findArt';
import { DustIcon, LockIcon } from './icons';
import { session, useGame } from './session';

export const carName = (car: Car): string => car.name ?? CAR[car.kind].name;

/** Picks the car that carries a trinket. */
function Carrier({ game, trinket }: { game: GameState; trinket: TrinketId }) {
  const all = [...game.train, ...game.storage];
  const fits = all.filter((c) => trinketFits(trinket, c));
  const holder = all.find((c) => c.trinket === trinket);
  if (fits.length === 0) return <p className="note">None of your cars can carry it yet.</p>;
  return (
    <label className="pick">Riding in
      <select value={holder?.id ?? ''} onChange={(e) => session.dispatch({ type: 'equip', trinket, id: e.target.value ? Number(e.target.value) : null })}>
        <option value="">Nowhere yet</option>
        {fits.map((c) => {
          const at = game.train.indexOf(c);
          return <option key={c.id} value={c.id}>{carName(c)}, {at < 0 ? 'in storage' : `car ${at + 1}`}{c.trinket && c.trinket !== trinket ? ` (swaps out ${FIND[c.trinket].name})` : ''}</option>;
        })}
      </select>
    </label>
  );
}

function Detail() {
  const { game, ui } = useGame();
  const { collection } = game;
  const find = FIND[ui.find ?? FINDS.find((f) => collection.found[f.id])?.id ?? 'boxes'];
  const rank = collection.found[find.id] ?? 0;
  const price = FIND_TUNING.dustPrice[find.rarity];
  const seats = seatsOn(game.train.length);
  const riding = find.kind === 'passenger' && aboard(game).includes(find.id);
  // With every seat taken, the last to board gives theirs up.
  const leaving = aboard(game).length >= seats ? aboard(game).at(-1) : undefined;
  return (
    <div className="find-detail">
      <FindArt id={find.id} size={56} />
      <div>
        <small className={`rarity ${find.rarity}`}>{RARITY_NAME[find.rarity]}{find.kind === 'trinket' && find.id !== 'owl' && rank > 0 ? ` · rank ${rank} of ${FIND_TUNING.maxRank}` : ''}</small>
        <h3>{find.name}</h3>
        <p>{find.kind === 'trinket' && find.id !== 'owl' && rank > 1 ? `${formatPercent(trinketBonus(rank))} on a ${find.fits[0]?.toUpperCase()}${find.fits.slice(1)} car` : find.effect}</p>
        <p className="note">{rank ? find.story : 'Not found yet.'}</p>
        {rank === 0 && (
          <button className="buy" disabled={collection.stardust < price} onClick={() => session.dispatch({ type: 'buyFind', find: find.id })}>
            <span className="num"><DustIcon /> {price} stardust</span>
          </button>
        )}
        {rank > 0 && find.kind === 'trinket' && <Carrier game={game} trinket={find.id} />}
        {rank > 0 && find.kind === 'passenger' && (seats > 0 || riding ? (
          <button className={riding ? 'plain' : 'buy'} onClick={() => session.dispatch({ type: 'seat', passenger: find.id, on: !riding })}>{riding ? 'Aboard. Ask to step off' : leaving ? `Swap with the ${FIND[leaving].name}` : 'Welcome aboard'}</button>
        ) : <p className="note">Passengers need a seat. There is one for every five cars.</p>)}
        {rank > 0 && find.kind !== 'trinket' && find.kind !== 'passenger' && <button className="plain" onClick={() => session.openPanel('decorate')}>Open Decorate</button>}
      </div>
    </div>
  );
}

export function Finds() {
  const { game, ui } = useGame();
  const { collection } = game;
  const count = Object.keys(collection.found).length;
  const on = aboard(game);
  return (
    <div className="finds" data-testid="finds">
      <section>
        <p className="finds-head">
          <b>{count} of {FINDS.length} found</b>
          <span><DustIcon /> <b className="num">{collection.stardust}</b> stardust</span>
          <span><b className="num">{on.length} of {seatsOn(game.train.length)}</b> seats taken</span>
        </p>
        <div className="find-grid">
          {FINDS.map((f) => {
            const rank = collection.found[f.id] ?? 0;
            return (
              <button
                key={f.id} className={`find-tile ${f.rarity} ${rank ? '' : 'missing'}`} aria-pressed={ui.find === f.id}
                aria-label={`${f.name}, ${RARITY_NAME[f.rarity]}${rank ? '' : ', not found yet'}`} title={f.name} onClick={() => session.setUi({ find: f.id })}
              >
                <FindArt id={f.id} size={38} />
                {rank === 0 && <LockIcon />}
                {rank > 1 && <i className="num">{rank}</i>}
                {f.kind === 'passenger' && on.includes(f.id) && <i className="on">✓</i>}
              </button>
            );
          })}
        </div>
      </section>
      <Detail />
    </div>
  );
}
