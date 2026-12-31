import { Matrix, Texture } from 'pixi.js';

/**
 * Brushwork. Scenery is painted once, stroke by stroke, onto off-screen canvases, then moved
 * around as pictures. Everything is seeded, so the world looks the same on every visit.
 */

/** Painted pixels per scenery unit. One unit is one pixel on a 1280 by 760 window. */
export const DETAIL = 1.5;

let sharpness = 1;

/** Slow computers paint the big pictures with fewer pixels. Call before anything is painted. */
export function paintAt(scale: number): void {
  sharpness = scale;
}

export type Random = () => number;

export function seeded(seed: number): Random {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

export function mix(a: number, b: number, t: number): number {
  const channel = (shift: number) => Math.round(((a >> shift) & 255) * (1 - t) + ((b >> shift) & 255) * t) << shift;
  return channel(16) | channel(8) | channel(0);
}

export const css = (color: number, alpha = 1): string =>
  `rgba(${(color >> 16) & 255},${(color >> 8) & 255},${color & 255},${alpha.toFixed(3)})`;

/** A canvas measured in scenery units. */
export function picture(width: number, height: number, paint: (c: CanvasRenderingContext2D) => void, detail = DETAIL): Texture {
  const share = width > 600 ? sharpness : 1;
  const scale = detail * share;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  // Paint on the processor: without a real graphics card, thousands of strokes take many seconds otherwise.
  const c = canvas.getContext('2d', { willReadFrequently: true });
  if (c) {
    c.scale(canvas.width / width, canvas.height / height);
    c.lineCap = 'round';
    c.lineJoin = 'round';
    paint(c);
  }
  const texture = Texture.from(canvas);
  // Reports the same size either way, so nothing on screen moves.
  texture.source.resolution = share;
  return texture;
}

/** One brush stroke: a few bristles that start and end unevenly. */
export function stroke(
  c: CanvasRenderingContext2D, random: Random, x: number, y: number, length: number, width: number, angle: number, color: number, alpha: number,
): void {
  const bristles = Math.max(3, Math.round(width / 3));
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  for (let i = 0; i < bristles; i += 1) {
    const across = ((i + 0.5) / bristles - 0.5) * width;
    const start = -length / 2 + random() * length * 0.22;
    const end = length / 2 - random() * length * 0.22;
    const bow = (random() - 0.5) * width * 0.5;
    c.strokeStyle = css(color, alpha * (0.45 + random() * 0.75));
    c.lineWidth = (width / bristles) * (1 + random() * 0.9);
    c.beginPath();
    c.moveTo(x + cos * start - sin * across, y + sin * start + cos * across);
    c.quadraticCurveTo(x - sin * (across + bow), y + cos * (across + bow), x + cos * end - sin * across, y + sin * end + cos * across);
    c.stroke();
  }
}

/** A soft round touch of color. */
export function dab(c: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, color: number, alpha: number): void {
  c.save();
  c.translate(x, y);
  c.scale(rx, ry);
  const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
  g.addColorStop(0, css(color, alpha));
  g.addColorStop(0.6, css(color, alpha * 0.75));
  g.addColorStop(1, css(color, 0));
  c.fillStyle = g;
  c.fillRect(-1, -1, 2, 2);
  c.restore();
}

function softCircle(stops: readonly (readonly [offset: number, color: string])[]): Texture {
  return picture(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    for (const [offset, color] of stops) g.addColorStop(offset, color);
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
  }, 1);
}

const once = (make: () => Texture): (() => Texture) => {
  let made: Texture | null = null;
  return () => (made ??= make());
};

/** A soft round light. */
export const glow = once(() => softCircle([
  [0, 'rgba(255,244,214,1)'], [0.35, 'rgba(255,236,190,0.45)'], [1, 'rgba(255,230,180,0)'],
]));

/** The sun: a clear disc with a melted edge. */
export const disc = once(() => softCircle([
  [0, 'rgba(255,253,243,1)'], [0.8, 'rgba(255,248,226,0.96)'], [0.9, 'rgba(255,244,214,0.5)'], [1, 'rgba(255,240,205,0)'],
]));

/** Clear at the bottom, solid at the top. Used to fade the reflection with depth. */
export const fadeUp = once(() => picture(4, 64, (c) => {
  const g = c.createLinearGradient(0, 0, 0, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.35, 'rgba(255,255,255,0.8)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g;
  c.fillRect(0, 0, 4, 64);
}, 1));

/** A soft puff, for steam, mist, and shadows. */
export const steam = once(() => softCircle([
  [0, 'rgba(255,252,248,0.95)'], [0.4, 'rgba(255,252,248,0.7)'], [0.75, 'rgba(255,252,248,0.2)'], [1, 'rgba(255,252,248,0)'],
]));

/** Broad, soft touches of light and shade laid over the train's shells, like a wash of paint. */
const brushed = once(() => {
  const texture = picture(512, 256, (c) => {
    const r = seeded(31);
    for (let i = 0; i < 90; i += 1) {
      const x = r() * 512;
      const y = r() * 256;
      const wide = 40 + r() * 80;
      const tall = 14 + r() * 26;
      const light = r() > 0.45;
      // Painted across every edge so the pattern repeats without seams.
      for (const dx of [-512, 0, 512]) for (const dy of [-256, 0, 256]) {
        dab(c, x + dx, y + dy, wide, tall, light ? 0xffffff : 0x2b2650, light ? 0.075 : 0.045);
      }
    }
  }, 1);
  texture.source.addressMode = 'repeat';
  return texture;
});

export const brushFill = () => ({ texture: brushed(), matrix: new Matrix().scale(0.6, 0.6), textureSpace: 'global' as const });

/** Fine paper grain laid over the whole picture. */
export const grain = once(() => {
  const size = 256;
  const texture = picture(size, size, (c) => {
    const r = seeded(97);
    const image = c.createImageData(size, size);
    for (let i = 0; i < image.data.length; i += 4) {
      const n = r() - 0.5;
      const v = n > 0 ? 255 : 40;
      image.data[i] = v;
      image.data[i + 1] = v;
      image.data[i + 2] = n > 0 ? 250 : 70;
      image.data[i + 3] = Math.abs(n) * 15;
    }
    c.putImageData(image, 0, 0);
  }, 1);
  texture.source.addressMode = 'repeat';
  return texture;
});
