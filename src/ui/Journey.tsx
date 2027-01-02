import type { ReactNode } from 'react';
import { FINDS } from '../content/finds';
import { STAMPS, type StampId, type StampTheme } from '../content/stamps';
import { TUNING } from '../content/tuning';
import { formatNumber, formatRate } from '../core/format';
import { findsOwned } from '../core/stamps';
import { kilometers } from './postcard';
import { session, useGame } from './session';

const INK: Record<StampTheme, readonly [light: string, dark: string]> = {
  build: ['#9aa6dc', '#5a639f'], dress: ['#eeb0ae', '#a9566f'], hunt: ['#9fcab0', '#3f7560'], travel: ['#f3c48f', '#a7683a'],
};

const number = (text: string): ReactNode => <text x="20" y="28" textAnchor="middle" fontSize="18" fontWeight="750" fill="currentColor" stroke="none">{text}</text>;
const SIGN: Record<StampId, ReactNode> = {
  company: <><rect x="7" y="17" width="11" height="9" rx="3" /><rect x="22" y="17" width="11" height="9" rx="3" /><path d="M12 13c4-6 12-6 16 0" /></>,
  five: number('5'), ten: number('10'), twenty: number('20'),
  everything: <><circle cx="13" cy="14" r="3.500" /><rect x="23" y="11" width="7" height="7" rx="1.500" /><path d="M9 29l4-7 4 7zM23 27c0-4 7-4 7 0s-7 4-7 0z" /></>,
  peace: <path d="M27 24A10 10 0 1 1 17 11a8 8 0 0 0 10 13zM26 10h5l-5 6h5" />,
  talents: <path d="M25 10a6 6 0 0 0-5 8l-9 9 2.500 2.500 9-9a6 6 0 0 0 8-7l-3.500 3.500-3.500-3.500 3.500-3.500z" />,
  served: <><path d="M9 27h22M11 27a9 9 0 0 1 18 0M20 18v-3" /><circle cx="20" cy="13.500" r="1.500" /></>,
  secret: <><rect x="12" y="18" width="16" height="12" rx="3" /><path d="M15 18v-3a5 5 0 0 1 10 0v3M20 23v3" /></>,
  secrets: <><rect x="12" y="18" width="16" height="12" rx="3" /><path d="M15 18v-4a5 5 0 0 1 9-3M20 23v3" /></>,
  level25: <path d="M20 29C8 21 11 12 16 12c3 0 4 3 4 4 0-1 1-4 4-4 5 0 8 9-4 17z" />,
  level75: <path d="M20 9l3.300 7 7.700.8-5.700 5.200 1.600 7.500L20 25.700l-6.900 3.800 1.600-7.500L9 16.800l7.700-.8z" />,
  paint: <path d="M12 28c-2 0-3-3 0-4s2-4 5-4 4 4 1 6-4 2-6 2zM20 19l9-10 2 2-9 10" />,
  named: <path d="M10 15h20v11H10zM14 20.500h12M10 15l-2 5.500 2 5.500M30 15l2 5.500-2 5.500" />,
  charm100: number('100'), charm300: number('300'),
  colors: <><circle cx="15" cy="17" r="6" /><circle cx="25" cy="17" r="6" /><circle cx="20" cy="25" r="6" /></>,
  finds: <><rect x="10" y="17" width="20" height="12" rx="2" /><path d="M10 21h20M20 17v12M20 17c-6 0-7-7-3-6 2 .5 3 6 3 6zm0 0c6 0 7-7 3-6-2 .5-3 6-3 6z" /></>,
  collector: <><path d="M12 11h16v6c0 6-4 9-8 9s-8-3-8-9zM12 13H8c0 5 2 7 5 7M28 13h4c0 5-2 7-5 7M20 26v4M15 30h10" /></>,
  legend: <path d="M25 27a10 10 0 1 1 0-16 9 9 0 0 0 0 16zM29 13v4M27 15h4" />,
  cabin: <><circle cx="12" cy="17" r="3" /><circle cx="20" cy="14" r="3" /><circle cx="28" cy="17" r="3" /><path d="M7 28c0-6 10-6 10-1M15 26c0-7 10-7 10 0M23 27c0-5 10-5 10 1" /></>,
  guarded: <path d="M20 9l9 3v8c0 5-4 9-9 11-5-2-9-6-9-11v-8zM15.500 20l3.500 3.500 6-7" />,
  wild: <path d="M9 29c8 0 2-9 10-9s3-9 12-9M27 8l4 3-4 3" />,
  stop10: <><path d="M20 31c-6-7-8-10-8-13a8 8 0 0 1 16 0c0 3-2 6-8 13z" /><circle cx="20" cy="18" r="2.500" /></>,
  gate: <path d="M9 31V19a11 11 0 0 1 22 0v12M15 31V20a5 5 0 0 1 10 0v11M6 31h28" />,
  postcard: <><rect x="8" y="12" width="24" height="17" rx="2" /><path d="M20 15v11M24 16h4v5h-4zM11 19h6M11 23h6" /></>,
};

/** A postage stamp, or its empty place on the page. */
function Stamp({ id, got }: { id: StampId; got: boolean }) {
  const spec = STAMPS.find((s) => s.id === id);
  if (!spec) return null;
  const [light, dark] = INK[spec.theme];
  return (
    <li className={`stamp ${got ? 'got' : ''}`}>
      <svg viewBox="0 0 40 40" width="52" height="52" fill="none" stroke="currentColor" strokeWidth="1.800" strokeLinecap="round" strokeLinejoin="round" style={got ? { color: dark } : undefined} aria-hidden="true">
        {got
          ? <><rect x="1.500" y="1.500" width="37" height="37" rx="2" fill="#fffdfb" stroke="#fffdfb" strokeWidth="3" strokeDasharray=".1 4.400" /><rect x="4" y="4" width="32" height="32" rx="2" fill={light} fillOpacity=".55" stroke="none" /></>
          : <rect x="2" y="2" width="36" height="36" rx="4" strokeDasharray="2 4" strokeWidth="1.300" />}
        {SIGN[id]}
      </svg>
      <b>{spec.name}</b>
      <small>{spec.goal}{got && <span className="visually-hidden">. Earned</span>}</small>
    </li>
  );
}

export function Stamps() {
  const { game } = useGame();
  return (
    <section className="stamps" data-testid="stamps">
      <ul tabIndex={0} aria-label="Stamps">{STAMPS.map((s) => <Stamp key={s.id} id={s.id} got={game.stamps.includes(s.id)} />)}</ul>
    </section>
  );
}

const Progress = ({ label, value, share }: { label: string; value: string; share: number }) => (
  <div className="toward">
    <span>{label} <b className="num">{value}</b></span>
    <div className="line" role="progressbar" aria-label={label} aria-valuenow={Math.round(Math.min(1, share) * 100)}><i style={{ width: `${Math.min(1, share) * 100}%` }} /></div>
  </div>
);

export function Journey() {
  const { game } = useGame();
  const { stats } = game;
  const { regionGoalStops: stops, regionGoalCoins: toll } = TUNING;
  const records: [string, string][] = [
    ['Longest train', `${stats.longestTrain} ${stats.longestTrain === 1 ? 'car' : 'cars'}`],
    ['Stops travelled', String(game.stops)],
    ['Distance', kilometers(game)],
    ['Highest charm', String(stats.bestCharm)],
    ['Finds collected', `${findsOwned(game)} of ${FINDS.length}`],
    ['Requests served', String(stats.requestsServed)],
    ['Best earnings', `${formatRate(stats.bestRate)}/s`],
  ];
  return (
    <div className="journey" data-testid="journey">
      <section>
        <h3>The road ahead</h3>
        {game.goalReached ? (
          <>
            <p>You reached the gate to the Lantern Coast. The line continues soon.</p>
            <button className="plain" onClick={() => session.setUi({ gate: true })}>See the gate</button>
          </>
        ) : (
          <>
            <p>A gate waits at the end of the Meadow Line.</p>
            <Progress label="Stops" value={`${Math.min(game.stops, stops)} of ${stops}`} share={game.stops / stops} />
            <Progress label="Coins in hand" value={`${formatNumber(game.coins)} of ${formatNumber(toll)}`} share={game.coins / toll} />
          </>
        )}
      </section>
      <section>
        <h3>Records</h3>
        <table className="breakdown"><tbody>{records.map(([name, value]) => <tr key={name}><th>{name}</th><td>{value}</td></tr>)}</tbody></table>
      </section>
      <section>
        <h3>Postcard</h3>
        <p>A picture of the whole train as it looks right now, to keep or send to someone.</p>
        <button className="buy" disabled={game.train.length === 0} onClick={() => session.makePostcard()}>Make a postcard</button>
      </section>
    </div>
  );
}

/** The arrival gate, standing where the meadow meets a lamplit night sea. */
export const GateArt = () => (
  <svg viewBox="0 0 440 190" className="gate-art" aria-hidden="true">
    <defs>
      <linearGradient id="gate-day" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#a9afdd" /><stop offset="1" stopColor="#f8d8c4" /></linearGradient>
      <linearGradient id="gate-night" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#272b5c" /><stop offset=".62" stopColor="#56589a" /><stop offset=".63" stopColor="#343a74" /><stop offset="1" stopColor="#262a5a" /></linearGradient>
      <radialGradient id="gate-lamp"><stop offset="0" stopColor="#ffe2a6" stopOpacity=".95" /><stop offset="1" stopColor="#ffcf86" stopOpacity="0" /></radialGradient>
      <clipPath id="gate-hole"><path d="M150 160V98a70 70 0 0 1 140 0v62z" /></clipPath>
    </defs>
    <path d="M0 0h440v190H0z" fill="url(#gate-day)" />
    <path d="M0 110c60-34 120-22 180-30s150-26 260 14v96H0z" fill="#b6bbd9" /><path d="M0 138c70-22 130-4 210-12s150-12 230 4v60H0z" fill="#8fb597" />
    <path d="M136 164V98a84 84 0 0 1 168 0v66z" fill="#f4eef4" /><path d="M136 164V98a84 84 0 0 1 84-84v20a64 64 0 0 0-64 64v66z" fill="#fffafa" />
    <g clipPath="url(#gate-hole)">
      <path d="M150 20h140v142H150z" fill="url(#gate-night)" />
      <g fill="#fff">{[[176, 62], [196, 44], [214, 70], [238, 48], [262, 66], [248, 84], [184, 86]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="1.200" />)}</g>
      <circle cx="222" cy="58" r="8" fill="#fdf3da" />
      <path d="M150 112l12-8 8 4 10-12 12 12 8-4 8 8zM244 112l10-10 10 6 12-14 16 18z" fill="#232650" />
      <g fill="#ffd894">{[166, 181, 192, 255, 268, 279].map((x, i) => <g key={x}><rect x={x} y={104 + (i % 2) * 2} width="2.600" height="3.400" /><rect x={x} y="118" width="2.200" height={10 + (i % 3) * 5} opacity=".4" /></g>)}</g>
    </g>
    <path d="M0 164h440v6H0z" fill="#dcdbe8" /><path d="M0 170h440v20H0z" fill="#79a184" />
    {[128, 312].map((x) => <g key={x}><circle cx={x} cy="92" r="30" fill="url(#gate-lamp)" /><path d={`M${x} 164v-64`} stroke="#4b5080" strokeWidth="4" /><rect x={x - 6} y="82" width="12" height="18" rx="5" fill="#ffe3ad" stroke="#4b5080" strokeWidth="2.500" /></g>)}
  </svg>
);
