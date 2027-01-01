// Renders the music and every effect without a sound card, and reports loudness. Nothing should be loud, sharp, or silent.
import { chromium } from '@playwright/test';
import { createServer } from 'vite';

const server = await createServer({ server: { port: 4194 }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH ?? '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const page = await browser.newPage();
await page.addInitScript('globalThis.__name = (f) => f');
await page.goto('http://localhost:4194/?dev=1&quality=low');
const rows = await page.evaluate(async () => {
  const at = (path: string): Promise<unknown> => import(/* @vite-ignore */ path);
  const { Player } = await at('/src/audio/sound.ts') as typeof import('../src/audio/sound');
  const { Composer, STEPS, STEP_SECONDS } = await at('/src/audio/score.ts') as typeof import('../src/audio/score');
  const measure = async (name: string, seconds: number, play: (p: InstanceType<typeof Player>) => void) => {
    const ctx = new OfflineAudioContext(2, 44100 * seconds, 44100);
    const player = new Player(ctx);
    for (const bus of [player.music, player.effects]) bus.gain.value = 0.6 ** 1.5;
    play(player);
    const data = (await ctx.startRendering()).getChannelData(0);
    let peak = 0;
    let sum = 0;
    let jump = 0;
    for (let i = 1; i < data.length; i += 1) {
      const v = data[i] ?? 0;
      peak = Math.max(peak, Math.abs(v));
      jump = Math.max(jump, Math.abs(v - (data[i - 1] ?? 0)));
      sum += v * v;
    }
    const dB = (x: number) => (20 * Math.log10(x || 1e-9)).toFixed(1);
    return { name, 'peak dB': dB(peak), 'average dB': dB(Math.sqrt(sum / data.length)), 'largest step': jump.toFixed(3) };
  };
  const band = (cars: Record<'food' | 'quiet' | 'nature' | 'lively' | 'neutral', number>, night: number) => (p: InstanceType<typeof Player>) => {
    const composer = new Composer(Math.random);
    for (let n = 0; n < 4; n += 1) for (const note of composer.phrase({ cars, night, travelling: true })) p.note(note, 0.1 + (n * STEPS + note.step) * STEP_SECONDS);
  };
  const none = { food: 0, quiet: 0, nature: 0, lively: 0, neutral: 0 };
  const all = { food: 5, quiet: 5, nature: 5, lively: 5, neutral: 0 };
  const out = [
    await measure('music, empty train', 30, band(none, 0)),
    await measure('music, full train', 30, band(all, 0)),
    await measure('music, full, night', 30, band(all, 1)),
    await measure('rails, travelling', 10, (p) => { for (let t = 0.1; t < 9; t += 0.92) p.rail(t, true); }),
    await measure('everything at once', 30, (p) => { band(all, 0)(p); for (let t = 0.1; t < 29; t += 0.92) p.rail(t, true); p.effect('legendary', 3); p.effect('milestone', 3); p.effect('secret', 3); }),
  ];
  const effects = ['press', 'lift', 'place', 'buy', 'upgrade', 'milestone', 'paint', 'depart', 'arrive', 'common', 'uncommon', 'rare', 'legendary', 'secret', 'visitor', 'won', 'lost'] as const;
  for (const e of effects) out.push(await measure(e, 3, (p) => p.effect(e, 0.05)));
  return out;
});
console.table(rows);
await browser.close();
await server.close();
