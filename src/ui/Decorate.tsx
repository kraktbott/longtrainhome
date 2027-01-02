import { useEffect, useState } from 'react';
import { CAR } from '../content/cars';
import { FIND, FINDS, type FindSpec } from '../content/finds';
import { ACCENTS, AURORA, NAME_LIMIT, PAINTS, type PaintSpec } from '../content/looks';
import { carCharm, charmBoost, totalCharm } from '../core/finds';
import { formatCost } from '../core/format';
import { copyLookCost, findCar, repaintCost } from '../core/game';
import { FindArt } from './findArt';
import { carName } from './Finds';
import { CharmIcon, CoinIcon, LockIcon } from './icons';
import { session, useGame } from './session';

const hex = (color: number): string => `#${color.toString(16).padStart(6, '0')}`;

/** A text box that saves when you press Enter or leave it. */
export function NameBox({ label, value, fallback, save }: { label: string; value: string; fallback: string; save: (name: string) => void }) {
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);
  return (
    <label className="name">{label}
      <input
        value={text} placeholder={fallback} maxLength={NAME_LIMIT} spellCheck={false} onChange={(e) => setText(e.target.value)}
        onBlur={() => save(text)} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }}
      />
      {text.length >= NAME_LIMIT - 4 && <small className="num">{text.length}/{NAME_LIMIT}</small>}
    </label>
  );
}

export function Decorate() {
  const { game, ui } = useGame();
  const car = (ui.selected === null ? null : findCar(game, ui.selected)) ?? game.train[0];
  const charm = totalCharm(game);
  const { found } = game.collection;
  if (!car) return <p className="empty">Buy a car first, then come back to dress it up.</p>;
  const { look = {} } = car;
  const fee = repaintCost(car);
  const poor = fee > game.coins;
  const wear = (patch: Parameters<typeof session.wear>[1]) => session.wear(car.id, patch);
  const swatch = (p: PaintSpec, locked: boolean, blocked: boolean) => (
    <button
      key={p.id} className="swatch" aria-pressed={look.paint === p.id} disabled={locked || blocked} title={locked ? `${p.name}: not found yet` : p.name} aria-label={`${p.name} paint${locked ? ', not found yet' : ''}`}
      style={{ background: p.id === 'aurora' ? 'linear-gradient(135deg, #a6f0dc, #7f78d6 60%, #e8a6d8)' : `linear-gradient(${hex(p.light)}, ${hex(p.dark)})` }}
      onClick={() => wear({ paint: look.paint === p.id ? null : p.id })}
    >{locked && <LockIcon />}</button>
  );
  const part = (kind: 'roof' | 'trim') => (
    <div className="parts">
      {FINDS.filter((f): f is Extract<FindSpec, { kind: 'roof' | 'trim' }> => f.kind === kind).map((f) => {
        const owned = Boolean(found[f.id]);
        const on = look[kind] === f.id;
        return (
          <button
            key={f.id} className={`find-tile ${f.rarity} ${owned ? '' : 'missing'}`} aria-pressed={on} disabled={!owned}
            title={owned ? f.name : `${f.name}: not found yet`} aria-label={`${f.name}, ${f.charm} charm${owned ? '' : ', not found yet'}`}
            onClick={() => wear(f.kind === 'roof' ? { roof: on ? null : f.id } : { trim: on ? null : f.id })}
          ><FindArt id={f.id} size={38} />{owned ? <i>+{f.charm}</i> : <LockIcon />}</button>
        );
      })}
    </div>
  );
  const copy = copyLookCost(game, car.id);
  const onTrain = game.train.some((c) => c.id === car.id);
  return (
    <div className="decorate" data-testid="decorate">
      <section>
        <h3>{carName(car)} <small>{carCharm(car)} charm</small></h3>
        <NameBox key={car.id} label="Name" value={car.name ?? ''} fallback={CAR[car.kind].name} save={(name) => session.dispatch({ type: 'rename', id: car.id, name })} />
        <NameBox label="Train" value={game.trainName} fallback="Name the train" save={(name) => session.dispatch({ type: 'rename', id: null, name })} />
      </section>
      <section>
        <h3>Paint <small>{car.painted ? 'Changes are free' : <>First coat <CoinIcon size={12} /> <span className={poor ? 'bad' : ''}>{formatCost(fee)}</span></>}</small></h3>
        <div className="swatches">{PAINTS.map((p) => swatch(p, false, poor))}{swatch(AURORA, !found.aurora, false)}</div>
      </section>
      <section>
        <h3>Accent</h3>
        <div className="swatches accents">
          {ACCENTS.map((a) => (
            <button
              key={a.id} className="swatch" style={{ background: hex(a.color) }} title={a.name} aria-label={`${a.name} accent`} aria-pressed={look.accent === a.id}
              disabled={poor && look.paint !== 'aurora'} onClick={() => wear({ accent: look.accent === a.id ? null : a.id })}
            />
          ))}
        </div>
      </section>
      <section><h3>Roof</h3>{part('roof')}</section>
      <section><h3>Trim</h3>{part('trim')}</section>
      <section className="charm">
        <h3><CharmIcon /> {charm} charm</h3>
        <p className="note">Rare finds are <b>{charmBoost(charm).toFixed(2)}×</b> as likely. Different paints add charm, too.</p>
        <button className="plain" disabled={!car.look || !onTrain || copy > game.coins || game.train.length < 2} onClick={() => session.dispatch({ type: 'copyLook', id: car.id })}>
          Copy look to all{copy > 0 && <span className="num"> <CoinIcon size={12} /> {formatCost(copy)}</span>}
        </button>
        <button className="plain" disabled={game.train.length === 0} onClick={() => session.makePostcard()}>Make a postcard</button>
        {found.moonlight && (
          <button className="plain" aria-pressed={game.collection.moonlight} onClick={() => session.dispatch({ type: 'skin', on: !game.collection.moonlight })}>
            {FIND.moonlight.name}: {game.collection.moonlight ? 'on' : 'off'}
          </button>
        )}
      </section>
    </div>
  );
}
