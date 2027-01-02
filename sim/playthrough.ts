// Plays the real game in a browser from an empty save to the end of the region, at 120x speed, using only the interface.
import { chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { build, preview } from 'vite';

await build({ logLevel: 'error' });
const server = await preview({ preview: { port: 4192 }, logLevel: 'error' });
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH ?? '/usr/bin/google-chrome',
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const problems: string[] = [];
page.on('console', (m) => m.type() === 'error' && problems.push(m.text()));
page.on('pageerror', (e) => problems.push(e.message));
// The script runner adds this helper to functions it sends to the page.
await page.addInitScript('globalThis.__name = (f) => f');
await page.goto('http://localhost:4192/?dev=1&quality=low');
await page.waitForSelector('.card img[src]');
await page.getByRole('button', { name: '120× speed' }).click();

const read = () => page.evaluate(() => {
  const save = JSON.parse(localStorage.getItem('long-train-home.test-save') ?? 'null') as { game: { stops: number; coins: number; goalReached: boolean; train: { specialty?: string }[]; stamps: string[]; pairsFound: string[]; collection: { found: Record<string, number> }; stats: { activeSeconds: number; bestRate: number; requestsServed: number; encountersWon: number; encountersLost: number; trips: Record<string, number> } } } | null;
  return save?.game ?? null;
});
const started = Date.now();
let turn = 0;
let logged = -1;
let saving = false;
while (Date.now() - started < 100_000) {
  turn += 1;
  if (saving) {
    // Every stop is done, so save for the toll instead of spending.
    await page.waitForTimeout(300);
    if ((await read())?.goalReached) break;
    continue;
  }
  // One round of what a player would click, sent as real clicks on enabled buttons.
  const next = await page.evaluate((n) => {
    const click = (selector: string) => {
      const list = [...document.querySelectorAll<HTMLButtonElement>(selector)].filter((b) => !b.disabled);
      const target = list.at(-1);
      target?.click();
      return Boolean(target);
    };
    click('[data-testid=wave]');
    // The dearest route the guards can handle, or the gentle one.
    if (document.querySelector('[data-testid=routes]')) {
      const cards = [...document.querySelectorAll<HTMLElement>('[data-testid=route]')];
      const safe = cards.filter((c) => c.querySelector('.forecast.safe'));
      (safe[n % Math.max(1, safe.length)] ?? cards[0])?.querySelector<HTMLButtonElement>('[data-testid=set-off]')?.click();
    } else click('[data-testid=choose-route]');
    if (!document.querySelector('[data-testid=build]')) document.querySelector<HTMLButtonElement>('.tab')?.click();
    if (n % 3 === 0) click('.slot-card .buy');
    const cars = document.querySelectorAll<HTMLButtonElement>('[data-testid=car]');
    const fresh = [...document.querySelectorAll<HTMLButtonElement>('.card.new:not([data-kind=guard]) .buy')].some((b) => !b.disabled);
    if (!document.querySelector('.slot-card')) return 'wait';
    const full = !document.querySelector('.slot-hit');
    if (fresh && full) {
      // Make room for something new by storing the oldest repeat, as a player would.
      const order = ['tea', 'sleeper', 'greenhouse', 'bakery', 'library', 'music', 'workshop'];
      const kinds = [...cars].map((c) => c.dataset.kind ?? '');
      const spare = order.find((k) => kinds.filter((x) => x === k).length > 1);
      [...cars].find((c) => c.dataset.kind === spare && c.getAttribute('aria-pressed') !== 'true')?.click();
      return 'store';
    }
    if (!full && cars.length >= 6 && !document.querySelector('[data-testid=car][data-kind=guard]') && click('.card[data-kind=guard] .buy')) return 'guard';
    if (!full && !click('.card.new:not([data-kind=guard]) .buy')) click('.card:not([data-kind=guard]) .buy');
    const car = cars[n % Math.max(1, cars.length)];
    if (car && car.getAttribute('aria-pressed') !== 'true') car.click();
    return 'upgrade';
  }, turn);
  if (next === 'store') {
    await page.evaluate(() => document.querySelectorAll<HTMLButtonElement>('.moves .plain')[1]?.click());
    await page.evaluate(() => [...document.querySelectorAll<HTMLButtonElement>('.card.new:not([data-kind=guard]) .buy')].find((b) => !b.disabled)?.click());
    continue;
  }
  await page.evaluate((n) => {
    const buttons = document.querySelectorAll<HTMLButtonElement>('.upgrades .buy');
    if (buttons[2] && !buttons[2].disabled) buttons[2].click();
    // A new specialty: one or the other, by turns. Once chosen, the pair is hidden.
    document.querySelectorAll<HTMLButtonElement>('.option')[n % 2]?.click();
    document.querySelector<HTMLButtonElement>('.served .plain')?.click();
    if (n % 5 === 0) document.querySelectorAll<HTMLButtonElement>('.moves .plain')[0]?.click();
  }, turn);
  await page.waitForTimeout(150);
  const game = await read();
  if (game && game.stops % 5 === 0 && game.stops !== logged) {
    logged = game.stops;
    console.log(`stop ${game.stops}: ${(game.stats.activeSeconds / 60).toFixed(0)} min, ${game.train.length} cars, best ${game.stats.bestRate.toExponential(1)}/s`);
  }
  if (game?.goalReached) break;
  saving = (game?.stops ?? 0) >= 30;
}
const end = await read();
console.log(end?.goalReached ? 'Reached the end of the region.' : 'Did NOT reach the end.', `Secret pairs: ${end?.pairsFound.join(', ')}. Trips: ${JSON.stringify(end?.stats.trips)}. Encounters won ${end?.stats.encountersWon}, lost ${end?.stats.encountersLost}. Finds: ${Object.keys(end?.collection.found ?? {}).length}. Stamps: ${end?.stamps.length}. Specialties: ${end?.train.filter((c) => c.specialty).length}. Requests served: ${end?.stats.requestsServed}. Problems: ${problems.length ? problems.join(' | ') : 'none'}`);
// The finished game doubles as a sample save for each released version.
mkdirSync('.shots', { recursive: true });
writeFileSync('.shots/playthrough-save.json', await page.evaluate(() => localStorage.getItem('long-train-home.test-save') ?? ''));
await page.screenshot({ path: '.shots/playthrough-end.png' });
await browser.close();
await server.close();
if (!end?.goalReached || problems.length) process.exit(1);
