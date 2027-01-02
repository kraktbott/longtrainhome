import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { CAR, SECRET_EFFECT, SECRET_PAIRS } from '../content/cars';
import { TUNING } from '../content/tuning';
import { nextHint, suggest, type Hint, type Suggestion } from '../core/advice';
import { awayCap } from '../core/game';
import { formatDuration, formatNumber, formatPercent } from '../core/format';
import { CloseIcon, CoinIcon } from './icons';
import { GateArt } from './Journey';
import { NameBox } from './Decorate';
import { postcardFacts, trainTitle } from './postcard';
import { playing, session, TOUCH, useGame, type Graphics } from './session';

/** Tab goes around inside an open dialog instead of wandering off behind it. */
function keepInside(event: KeyboardEvent<HTMLDivElement>): void {
  if (event.key !== 'Tab') return;
  const stops = [...event.currentTarget.querySelectorAll<HTMLElement>('button:not(:disabled), a[href], input, select, textarea')];
  const [first, last] = [stops[0], stops.at(-1)];
  const at = document.activeElement;
  if (event.shiftKey && (at === first || at === event.currentTarget)) { event.preventDefault(); last?.focus(); }
  if (!event.shiftKey && at === last) { event.preventDefault(); first?.focus(); }
}

function Dialog({ title, onClose, children, kind = '' }: { title: string; onClose: () => void; children: ReactNode; kind?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const before = document.activeElement;
    ref.current?.focus();
    return () => { if (before instanceof HTMLElement) before.focus(); };
  }, []);
  return (
    <div className={`dialog panel ${kind}`} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={ref} onKeyDown={keepInside}>
      <button className="close" aria-label="Close" onClick={onClose}><CloseIcon /></button>
      <h2>{title}</h2>
      {children}
    </div>
  );
}

function suggestionText(s: Suggestion): string {
  switch (s.type) {
    case 'car': return `You can afford your first ${s.car.name}.`;
    case 'slot': return 'You can afford another slot for the train.';
    case 'upgrade': return `Your ${CAR[s.car.kind].name} is ready for an upgrade.`;
    case 'trip': return 'The line is clear for another trip.';
  }
}

function followSuggestion(s: Suggestion): void {
  session.setUi({ away: null });
  if (s.type === 'upgrade') session.select(s.car.id);
  else if (s.type === 'trip') session.toggleRoutes();
  else session.setUi({ panel: 'build' });
}

const SUGGESTION_BUTTON: Record<Suggestion['type'], string> = {
  car: 'Open Build', slot: 'Open Build', upgrade: 'Show me', trip: 'Choose a route',
};

function Welcome() {
  const { game, ui } = useGame();
  if (!ui.away) return null;
  const next = suggest(game);
  const close = () => session.setUi({ away: null });
  return (
    <Dialog title="Welcome back" onClose={close}>
      <p>You were away for {formatDuration(ui.away.seconds)}. The train kept rolling and earned</p>
      <p className="big num"><CoinIcon size={28} />{formatNumber(ui.away.coins)}</p>
      <p className="note">Half of its usual pace{ui.away.capped ? ', for the first ' + Math.round(awayCap(game) / 3600) + ' hours' : ''}.</p>
      {next && <p>{suggestionText(next)}</p>}
      <div className="row">
        {next && <button className="buy" onClick={() => followSuggestion(next)}>{SUGGESTION_BUTTON[next.type]}</button>}
        <button className="plain" onClick={close}>Back to the train</button>
      </div>
    </Dialog>
  );
}

function Discovery() {
  const { ui } = useGame();
  const pair = SECRET_PAIRS.find((p) => p.id === ui.discovery);
  useEffect(() => {
    if (!pair) return undefined;
    const timer = setTimeout(() => session.setUi({ discovery: null }), 9000);
    return () => clearTimeout(timer);
  }, [pair]);
  if (!pair) return null;
  return (
    <button className="discovery" data-testid="discovery" onClick={() => session.setUi({ discovery: null })}>
      <small>You found a secret pair</small>
      <strong>{pair.name}</strong>
      <span>{pair.story}</span>
      <b>{CAR[pair.cars[0]].name} and {CAR[pair.cars[1]].name}: {formatPercent(SECRET_EFFECT)} each</b>
    </button>
  );
}

function Volume({ label, of }: { label: string; of: 'music' | 'effects' }) {
  return (
    <label className="volume">{label}
      <input
        type="range" min="0" max="100" step="5" value={Math.round(session.volumes[of] * 100)}
        onChange={(e) => session.setVolumes({ ...session.volumes, [of]: Number(e.target.value) / 100 })}
        onPointerUp={() => session.play('milestone')}
      />
    </label>
  );
}

function Settings() {
  const { ui } = useGame();
  const [text, setText] = useState('');
  const [message, setMessage] = useState('');
  const [sure, setSure] = useState(false);
  if (!ui.settings) return null;
  const download = () => {
    const url = URL.createObjectURL(new Blob([session.exportSave()], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'long-train-home-save.json';
    link.click();
    URL.revokeObjectURL(url);
    setMessage('Saved to your downloads.');
  };
  const bring = (value: string) => {
    try {
      session.importSave(value);
      setText('');
      session.setUi({ settings: false });
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'That save could not be read.');
    }
  };
  return (
    <Dialog title="Settings" onClose={() => session.setUi({ settings: false })}>
      <Volume label="Music" of="music" />
      <Volume label="Train and effects" of="effects" />
      <label className="check">
        <input type="checkbox" checked={session.reducedMotion} onChange={(e) => session.setReducedMotion(e.target.checked)} />
        Reduced motion
      </label>
      <label className="volume">Graphics
        <select value={session.graphics} onChange={(e) => session.setGraphics(e.target.value as Graphics)}>
          <option value="auto">Automatic{session.graphics === 'auto' && session.struggling ? ' (light)' : ''}</option>
          <option value="full">Full</option>
          <option value="light">Light, for slower devices</option>
        </select>
      </label>
      <h3>Your save</h3>
      <p className="note">The game saves by itself in this browser. Export a copy to keep it safe or move it to another device.</p>
      <div className="row">
        <button className="plain" onClick={download}>Export save</button>
        <label className="plain file">
          Import from a file
          <input type="file" accept="application/json,.json" onChange={(e) => { const file = e.target.files?.[0]; if (file) void file.text().then(bring); e.target.value = ''; }} />
        </label>
      </div>
      <label className="paste">Or paste a save here
        <textarea rows={2} value={text} onChange={(e) => setText(e.target.value)} spellCheck={false} />
      </label>
      <button className="plain" disabled={!text.trim()} onClick={() => bring(text)}>Import pasted save</button>
      <p role="status" className="note">{message}</p>
      <h3>Start over</h3>
      {sure ? (
        <div className="row">
          <button className="danger" onClick={() => { setSure(false); session.reset(); }}>Yes, erase this train</button>
          <button className="plain" onClick={() => setSure(false)}>Keep it</button>
        </div>
      ) : <button className="plain" onClick={() => setSure(true)}>Reset…</button>}
    </Dialog>
  );
}

const HINTS: Record<Hint, string> = {
  'first-car': 'Buy the Tea Car below to start earning.',
  'first-upgrade': `${TOUCH ? 'Tap' : 'Click'} the Tea Car to upgrade it.`,
  'second-car': 'You can afford the Sleeper now.',
  'first-trip': 'Choose a route when you’re ready. New cars wait at the stops.',
  travelling: 'Cars affect the ones beside them. Food likes Nature, and there’s a Greenhouse at the next stop.',
  'first-neighbors': `Food and Nature help each other. ${TOUCH ? 'Hold a car, then move it' : 'Drag a car'} to put them side by side.`,
  'first-find': 'Open Decorate to try on the Window Boxes. Charm makes rare finds likelier.',
  'first-guard': 'Scenic and Wild routes are open. A Guard Car keeps cargo safe there.',
  'first-specialty': `A car is ready for a specialty. ${TOUCH ? 'Tap' : 'Click'} the star to choose.`,
  'first-request': 'Some routes have requests. They pay extra if you arrange the train for them.',
  serving: 'Arrange the train the way they asked, if it’s worth it. It pays for as long as you keep it up.',
  'first-slot': 'The train is full. You can buy another slot in Build.',
};

function Messages() {
  const { game, ui } = useGame();
  const hint = nextHint(game);
  return (
    <div className={`messages ${ui.panel || ui.selected !== null ? 'busy' : ''} ${ui.selected !== null && ui.panel !== 'decorate' ? 'beside' : ''}`} aria-live="polite">
      {ui.saveFailed && <div className="toast warn"><b>This browser isn’t saving your game</b><span>Export a copy in Settings before you close this page.</span></div>}
      {!session.covered && ui.toasts.map((t) => (
        <div key={t.key} className="toast" data-testid="toast"><b>{t.text}</b>{t.detail && <span>{t.detail}</span>}</div>
      ))}
      {hint && !(hint === 'first-specialty' && ui.selected !== null) && !ui.drag && ui.toasts.length === 0 && !ui.discovery && !ui.arrival && !ui.routes && !playing(game) && (hint === 'first-car' || session.hintIsFresh(hint)) && <div className="hint" data-testid="hint">{HINTS[hint]}</div>}
    </div>
  );
}

function Elsewhere() {
  const { ui } = useGame();
  if (!ui.elsewhere) return null;
  return (
    <div className="cover">
      <Dialog title="Playing in another window" onClose={() => window.location.reload()}>
        <p>This window is paused so the two don’t overwrite each other.</p>
        <button className="buy" onClick={() => window.location.reload()}>Play here instead</button>
      </Dialog>
    </div>
  );
}

function Gate() {
  const { game, ui } = useGame();
  if (!ui.gate) return null;
  const close = () => session.setUi({ gate: false });
  return (
    <Dialog title="The Lantern Coast" kind="gate" onClose={close}>
      <GateArt />
      <p>{game.trainName || 'Your train'} has crossed the whole Meadow Line, {game.train.length} cars long. Beyond this gate there’s a night sea, and towns lit by lanterns.</p>
      <p><b>The line continues soon.</b> The toll is {formatNumber(TUNING.regionGoalCoins)} coins. Nothing is taken until the coast opens, and the meadow is yours to roam.</p>
      <div className="row">
        <button className="buy" onClick={() => session.makePostcard()}>Make a postcard</button>
        <button className="plain" onClick={close}>Back to the train</button>
      </div>
    </Dialog>
  );
}

function PostcardView({ card }: { card: HTMLCanvasElement }) {
  const { game } = useGame();
  const [image, setImage] = useState<{ blob: Blob; url: string } | null>(null);
  const [message, setMessage] = useState('');
  useEffect(() => {
    let url = '';
    card.toBlob((blob) => {
      if (!blob) { setMessage('This browser could not make the picture.'); return; }
      url = URL.createObjectURL(blob);
      setImage({ blob, url });
    }, 'image/png');
    return () => URL.revokeObjectURL(url);
  }, [card]);
  const fileName = `${trainTitle(game).replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').toLowerCase() || 'train'}.png`;
  const file = image && new File([image.blob], fileName, { type: 'image/png' });
  // Phones share pictures; computers copy them.
  const canShare = TOUCH && file && typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] });
  const canCopy = typeof ClipboardItem !== 'undefined' && 'clipboard' in navigator;
  const copy = () => {
    if (!image) return;
    navigator.clipboard.write([new ClipboardItem({ 'image/png': image.blob })])
      .then(() => setMessage('Copied. Paste it anywhere.'), () => setMessage('This browser won’t copy pictures. Download it instead.'));
  };
  return (
    <Dialog title="Your postcard" kind="postcard" onClose={() => session.setUi({ postcard: null })}>
      {!image && <div className="developing" style={{ aspectRatio: `${card.width} / ${card.height}` }}>{message ? '' : 'Developing your postcard…'}</div>}
      {image && <img src={image.url} alt={`${trainTitle(game)}. ${postcardFacts(game)}`} />}
      <div className="row">
        {canShare && <button className="buy" onClick={() => { navigator.share({ files: [file] }).catch(() => undefined); }}>Share</button>}
        {image && <a className={canShare ? 'plain' : 'buy'} href={image.url} download={fileName} onClick={() => setMessage('Saved to your downloads.')}>Download</a>}
        {canCopy && <button className="plain" onClick={copy}>Copy picture</button>}
      </div>
      <NameBox label="Name on the card" value={game.trainName} fallback="Name the train" save={(name) => {
        if (name.trim() === game.trainName) return;
        session.dispatch({ type: 'rename', id: null, name });
        session.makePostcard();
      }} />
      {message && <p role="status" className="note">{message}</p>}
    </Dialog>
  );
}

export function Dialogs() {
  const { ui } = useGame();
  return (
    <>
      <Messages />
      <Discovery />
      <Welcome />
      <Settings />
      <Gate />
      {ui.postcard && <PostcardView card={ui.postcard} />}
      <Elsewhere />
    </>
  );
}
