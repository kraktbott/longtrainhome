import { TUNING } from '../content/tuning';
import { totalCharm } from '../core/finds';
import type { GameState } from '../core/game';
import { distanceOf } from '../core/stamps';

const FONT = '"Figtree Variable", system-ui, sans-serif';

export const kilometers = (game: GameState): string => `${Math.floor(distanceOf(game)).toLocaleString('en-US')} km`;

export const trainTitle = (game: GameState): string => game.trainName || 'The Long Train Home';

/** What a postcard says under the picture. */
export function postcardFacts(game: GameState): string {
  const cars = `${game.train.length} ${game.train.length === 1 ? 'car' : 'cars'}`;
  return [cars, `${totalCharm(game)} charm`, kilometers(game), game.goalReached ? 'End of the Meadow Line' : `Meadow Line, stop ${game.stops} of ${TUNING.regionGoalStops}`].join('   ·   ');
}

/** A little postage stamp with a postmark over its corner. */
function postage(c: CanvasRenderingContext2D, x: number, y: number, size: number, stops: number): void {
  const w = 118;
  const h = 142;
  c.save();
  c.translate(x, y);
  c.scale(size, size);
  c.fillStyle = '#fffdfb';
  c.shadowColor = 'rgb(46 44 82 / 0.3)';
  c.shadowBlur = 12;
  c.fillRect(0, 0, w, h);
  c.shadowBlur = 0;
  c.globalCompositeOperation = 'source-atop';
  const sky = c.createLinearGradient(0, 10, 0, h - 10);
  sky.addColorStop(0, '#8f95cf');
  sky.addColorStop(0.6, '#f0c0b2');
  sky.addColorStop(1, '#f7d9b8');
  c.fillStyle = sky;
  c.fillRect(11, 11, w - 22, h - 22);
  c.fillStyle = '#fff6df';
  c.beginPath();
  c.arc(w * 0.62, 56, 14, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#83ab8d';
  c.beginPath();
  c.moveTo(11, 98);
  c.quadraticCurveTo(w * 0.4, 76, w - 11, 96);
  c.lineTo(w - 11, h - 11);
  c.lineTo(11, h - 11);
  c.fill();
  c.fillStyle = '#f7f4fa';
  c.beginPath();
  c.roundRect(24, 92, 62, 16, [6, 14, 3, 3]);
  c.fill();
  c.fillStyle = '#3a3f72';
  c.fillRect(24, 103, 64, 6);
  c.globalCompositeOperation = 'source-over';
  c.strokeStyle = 'rgb(58 63 114 / 0.7)';
  c.fillStyle = 'rgb(58 63 114 / 0.8)';
  c.lineWidth = 3;
  c.translate(-18, h - 26);
  c.rotate(-0.16);
  for (const r of [46, 38]) {
    c.beginPath();
    c.arc(0, 0, r, 0, Math.PI * 2);
    c.stroke();
  }
  c.textAlign = 'center';
  c.font = `700 15px ${FONT}`;
  c.fillText('STOP', 0, -8);
  c.font = `750 30px ${FONT}`;
  c.fillText(String(stops), 0, 20);
  c.restore();
}

/** Frames the painted train as a card with its name and travels. */
export function drawPostcard(art: HTMLCanvasElement, game: GameState): HTMLCanvasElement {
  // Long trains make wide cards, which are mostly seen small, so everything printed on them grows too.
  const size = Math.max(1, art.width / 1700);
  const edge = Math.round(34 * size);
  const foot = Math.round(148 * size);
  const canvas = document.createElement('canvas');
  canvas.width = art.width + edge * 2;
  canvas.height = art.height + edge + foot;
  const c = canvas.getContext('2d');
  if (!c) return art;
  c.fillStyle = '#fffdfb';
  c.fillRect(0, 0, canvas.width, canvas.height);
  c.save();
  c.beginPath();
  c.roundRect(edge, edge, art.width, art.height, 14);
  c.clip();
  c.drawImage(art, edge, edge);
  c.restore();
  postage(c, canvas.width - edge - 158 * size, edge + 34 * size, size, game.stops);
  const line = edge + art.height;
  c.fillStyle = '#25263f';
  c.font = `680 ${50 * size}px ${FONT}`;
  c.fillText(trainTitle(game), edge + 8 * size, line + 70 * size);
  c.fillStyle = '#4f506c';
  c.font = `520 ${27 * size}px ${FONT}`;
  c.fillText(postcardFacts(game), edge + 8 * size, line + 114 * size);
  c.textAlign = 'right';
  if (game.trainName) c.fillText('Long Train Home', canvas.width - edge - 8 * size, line + 114 * size);
  return canvas;
}
