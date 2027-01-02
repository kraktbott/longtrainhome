// Script time per frame with a full train. Headless Chrome draws in software, so frame rate itself means nothing here.
import { chromium } from '@playwright/test';
import { build, preview } from 'vite';
await build({ logLevel: 'error' });
const server = await preview({ preview: { port: 4191 }, logLevel: 'error' });
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH ?? '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const started = Date.now();
await page.goto('http://localhost:4191/?dev=1&quality=full');
await page.waitForSelector('.card img[src]');
console.log(`Ready to play after ${Date.now() - started} ms, longest freeze ${await page.evaluate<number>('new Promise((done) => new PerformanceObserver((l) => done(Math.round(Math.max(...l.getEntries().map((e) => e.duration))))).observe({ type: "longtask", buffered: true }))')} ms`);
const cdp = await page.context().newCDPSession(page);
await cdp.send('Performance.enable');
const read = async () => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((m) => [m.name, m.value]));
const frames = () => page.evaluate<number>('new Promise((done) => { let n = 0; const end = performance.now() + 5000; const f = () => { n += 1; if (performance.now() < end) requestAnimationFrame(f); else done(n); }; requestAnimationFrame(f); })');
for (const train of ['Twenty slots', 'Sixty cars']) {
  await page.getByRole('button', { name: train }).click();
  await page.waitForTimeout(1500);
  const a = await read();
  const n = await frames();
  const b = await read();
  const per = (k: string) => ((((b[k] ?? 0) - (a[k] ?? 0)) * 1000) / n).toFixed(2);
  console.log(`${train}: ${n} frames in 5s. Per frame: script ${per('ScriptDuration')} ms, style ${per('RecalcStyleDuration')} ms, layout ${per('LayoutDuration')} ms. DOM nodes ${b.Nodes}`);
}
await browser.close();
await server.close();
