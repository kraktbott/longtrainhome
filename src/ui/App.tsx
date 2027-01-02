import { useEffect } from 'react';
import { Arrival, EncounterBanner, PutBack } from './Arrival';
import { CarPanel } from './CarPanel';
import { Dialogs } from './Dialogs';
import DevPanel from './DevPanel';
import { Overlay, TooltipLayer } from './Overlay';
import { Routes } from './Routes';
import { session } from './session';
import { TopBar } from './TopBar';
import { Tray } from './Tray';

/** Whether focus was last moved with Tab, not by a click. */
let viaTab = false;
const clicked = () => { viaTab = false; };

function onKey(event: KeyboardEvent): void {
  if (event.key === 'Tab') viaTab = true;
  const target = event.target as HTMLElement;
  if (target.matches('textarea, select, input:not([type=checkbox])')) return;
  const { ui } = session;
  if (ui.elsewhere) return;
  // Nothing behind an open dialog should react.
  if (session.dialogOpen && event.key !== 'Escape') return;
  if ((event.ctrlKey || event.metaKey) && !event.shiftKey && event.key.toLowerCase() === 'z') {
    event.preventDefault();
    session.undo();
    return;
  }
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  switch (event.key) {
    case 'Escape':
      if (ui.drag) session.cancelDrag();
      else if (ui.away) session.setUi({ away: null });
      else if (ui.postcard) session.setUi({ postcard: null });
      else if (ui.gate) session.setUi({ gate: false });
      else if (ui.settings) session.setUi({ settings: false });
      else if (ui.routes) session.setUi({ routes: false, scouting: null });
      else if (ui.discovery) session.setUi({ discovery: null });
      else if (ui.arrival) session.setUi({ arrival: null });
      else if (ui.selected !== null && ui.panel !== 'decorate') session.select(null);
      else {
        session.openPanel(null);
        session.select(null);
      }
      break;
    case '1': session.togglePanel('build'); break;
    case '2': session.togglePanel('storage'); break;
    case '3': session.togglePanel('decorate'); break;
    case '4': session.togglePanel('finds'); break;
    case '5': session.togglePanel('notebook'); break;
    // The back of the train is on the left, so left means "toward the back".
    case 'ArrowLeft':
    case 'ArrowRight': {
      const offset = event.key === 'ArrowLeft' ? 1 : -1;
      event.preventDefault();
      if (event.shiftKey) session.nudge(offset);
      else session.step(offset);
      break;
    }
    case 'u':
    case 'U':
      if (ui.selected !== null) session.dispatch({ type: 'upgrade', id: ui.selected, count: 1 });
      break;
    case 'a':
    case 'A': session.toggleAll(); break;
    case ' ':
      // Space presses a button reached by keyboard. One left focused by a click must not be pressed (or bought) again.
      if (target.closest('input, label') || (viaTab && target.closest('button'))) return;
      event.preventDefault();
      if (target instanceof HTMLButtonElement) target.blur();
      session.toggleRoutes();
      break;
  }
}

/** Dragging the background or scrolling pans along the train. */
function useScenePointer(): void {
  useEffect(() => {
    const stage = document.getElementById('stage');
    if (!stage) return undefined;
    let last: number | null = null;
    let moved = 0;
    /** Fingers on the background. Two of them zoom. */
    const fingers = new Map<number, { x: number; y: number }>();
    const down = (e: PointerEvent) => {
      if (e.button !== 0) return;
      if (e.pointerType === 'touch') fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (fingers.size < 2) { last = e.clientX; moved = 0; }
    };
    const pinch = (e: PointerEvent): boolean => {
      if (fingers.size !== 2 || !fingers.has(e.pointerId)) return false;
      const spread = () => {
        const [a, b] = [...fingers.values()];
        return a && b ? { size: Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)), x: (a.x + b.x) / 2 } : { size: 20, x: 0 };
      };
      const before = spread();
      fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const after = spread();
      session.zoomBy(after.size / before.size, after.x);
      last = null;
      return true;
    };
    const move = (e: PointerEvent) => {
      if (pinch(e)) return;
      if (last === null) return;
      session.scene.panBy(e.clientX - last);
      moved += Math.abs(e.clientX - last);
      last = e.clientX;
    };
    const up = (e: PointerEvent) => {
      fingers.delete(e.pointerId);
      if (last !== null && moved < 5 && session.ui.panel !== 'decorate') session.select(null);
      last = null;
    };
    const cancel = (e: PointerEvent) => { fingers.delete(e.pointerId); last = null; };
    const wheel = (e: WheelEvent) => {
      if (e.target instanceof Element && e.target.closest('.panel, .dev')) {
        if (e.ctrlKey) e.preventDefault();
        return;
      }
      e.preventDefault();
      if (e.ctrlKey || e.metaKey) session.zoomBy(Math.exp(-e.deltaY * 0.0022), e.clientX);
      else session.scene.panBy(-(Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY));
    };
    stage.addEventListener('pointerdown', down);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', cancel);
    window.addEventListener('wheel', wheel, { passive: false });
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointerdown', clicked, true);
    return () => {
      stage.removeEventListener('pointerdown', down);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', cancel);
      window.removeEventListener('wheel', wheel);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pointerdown', clicked, true);
    };
  }, []);
}

export function App() {
  useScenePointer();
  return (
    <>
      <Overlay />
      <TopBar />
      <CarPanel />
      <Tray />
      <Routes />
      <Arrival />
      <PutBack />
      <EncounterBanner />
      <TooltipLayer />
      <Dialogs />
      {session.dev && <DevPanel />}
    </>
  );
}
