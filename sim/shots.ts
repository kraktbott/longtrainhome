// Screenshots of key states into .shots/. Pass part of a name to take only those: npm run shots -- drag,night
import { existsSync, mkdirSync } from 'node:fs';
import { chromium, type Browser, type Page } from '@playwright/test';
import { build, preview } from 'vite';

const only = process.argv[2] ?? '';
const wanted = (name: string) => only.split(',').some((part) => name.includes(part));
const press = (name: string) => (page: Page) => page.getByRole('button', { name, exact: true }).click();
const car = (page: Page, kind: string) => page.locator(`[data-testid=car][data-kind=${kind}]`).first();

async function openTab(page: Page, name: string): Promise<void> {
  const tab = page.locator('.tab', { hasText: name });
  if ((await tab.getAttribute('aria-pressed')) !== 'true') await tab.click();
}

async function hold(page: Page, kind: string, dx: number): Promise<void> {
  const box = await car(page, kind).boundingBox();
  if (!box) throw new Error(`${kind} is not on screen`);
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + dx / 2, y - 20, { steps: 4 });
  await page.mouse.move(x + dx, y - 30, { steps: 4 });
}

const later = async (page: Page, times: number) => { for (let i = 0; i < times; i += 1) await press('Later in the day')(page); };
const night = (page: Page) => later(page, 5);

/** Ten cars with some of everything on them. */
async function dressed(page: Page): Promise<void> {
  await press('Dressed up')(page);
}

const states: Record<string, (page: Page) => Promise<unknown>> = {
  'new-game': async () => undefined,
  'first-car': (p) => p.getByRole('button', { name: /^Buy Tea Car/ }).click(),
  'five-cars': async (p) => { await press('Five cars')(p); await p.keyboard.press('Escape'); },
  'five-selected': async (p) => { await press('Five cars')(p); await p.waitForTimeout(500); await car(p, 'tea').click(); },
  specialty: async (p) => { await press('Ten for a trip')(p); await p.waitForTimeout(500); await p.getByTestId('chooser').first().click(); },
  request: async (p) => { await press('Ten for a trip')(p); await press('Ask for a parade')(p); await p.getByTestId('choose-route').click(); },
  'request-trip': async (p) => { await press('Ten for a trip')(p); await press('Ask for a parade')(p); await p.getByTestId('choose-route').click(); await p.getByTestId('set-off').first().click(); },
  'five-hover': async (p) => { await press('Five cars')(p); await p.waitForTimeout(500); await car(p, 'greenhouse').hover(); },
  'five-build': async (p) => { await press('Five cars')(p); await openTab(p, 'Build'); },
  drag: async (p) => { await press('Five cars')(p); await p.waitForTimeout(700); await hold(p, 'tea', -260); },
  'ten-cars': press('All ten, to arrange'),
  'ten-build': async (p) => { await press('All ten, to arrange')(p); await openTab(p, 'Build'); },
  'twenty-cars': async (p) => { await press('Twenty slots')(p); await p.keyboard.press('Escape'); },
  'twenty-whole': async (p) => { await press('Twenty slots')(p); await press('Whole train')(p); },
  'twenty-drag': async (p) => { await press('Twenty slots')(p); await press('Whole train')(p); await p.waitForTimeout(900); await hold(p, 'music', -200); },
  notebook: async (p) => { await press('Five cars')(p); await p.keyboard.press('5'); },
  routes: async (p) => { await press('Five cars')(p); await p.getByTestId('choose-route').click(); await p.getByTestId('route').nth(1).hover(); },
  travelling: async (p) => { await press('Five cars')(p); await p.getByTestId('choose-route').click(); await p.getByTestId('set-off').nth(1).click(); await p.waitForTimeout(3000); },
  arrival: async (p) => { await press('Five cars')(p); await press('120× speed')(p); await p.getByTestId('choose-route').click(); await p.getByTestId('set-off').nth(1).click(); await p.getByTestId('arrival').waitFor(); },
  decorate: async (p) => { await dressed(p); await p.keyboard.press('3'); },
  'decorated-cars': async (p) => { await dressed(p); await p.keyboard.press('Escape'); },
  finds: async (p) => { await press('Five cars')(p); await press('All finds')(p); await p.keyboard.press('4'); await p.getByRole('button', { name: /^Brass Teapot/ }).click(); },
  'finds-few': async (p) => { await press('Five cars')(p); await p.keyboard.press('4'); },
  bandits: async (p) => { await press('Ten for a trip')(p); await press('Meet bandits')(p); await p.waitForTimeout(7000); },
  storm: async (p) => { await press('Ten for a trip')(p); await press('Meet storm')(p); await p.waitForTimeout(7000); },
  moths: async (p) => { await night(p); await press('Ten for a trip')(p); await press('Meet moths')(p); await p.waitForTimeout(7000); },
  night: async (p) => { await dressed(p); await p.keyboard.press('Escape'); await night(p); },
  sunset: async (p) => { await press('Five cars')(p); await later(p, 3.3); },
  storage: async (p) => { await press('Five cars')(p); await p.waitForTimeout(500); await car(p, 'tea').click(); await press('Store')(p); await p.keyboard.press('2'); },
  waving: async (p) => { await press('Ten for a trip')(p); await p.keyboard.press('Escape'); await press('Someone waves')(p); },
  journey: async (p) => { await dressed(p); await p.keyboard.press('5'); await press('Journey')(p); },
  stamps: async (p) => { await dressed(p); await p.keyboard.press('5'); await p.getByRole('button', { name: /^Stamps/ }).click(); },
  gate: async (p) => { await press('Twenty slots')(p); await press('Reach the gate')(p); await p.waitForTimeout(600); },
  'postcard-ten': async (p) => { await dressed(p); await p.keyboard.press('5'); await press('Journey')(p); await press('Make a postcard')(p); },
  'postcard-few': async (p) => { await press('Five cars')(p); await night(p); await p.keyboard.press('5'); await press('Journey')(p); await press('Make a postcard')(p); },
  welcome: async (p) => { await press('Five cars')(p); await press('Away 8 hours')(p); },
  settings: (p) => p.getByRole('button', { name: 'Settings' }).click(),
  discovery: async (p) => { await press('Five cars')(p); await p.waitForTimeout(500); await car(p, 'tea').click(); await p.keyboard.press('Shift+ArrowLeft'); },
};

async function shoot(browser: Browser, url: string, name: string, width: number, height: number): Promise<void> {
  const page = await browser.newPage({ viewport: { width, height } });
  page.on('console', (m) => m.type() === 'error' && console.log(`${name}: ${m.text()}`));
  page.on('pageerror', (e) => console.log(`${name}: ${e.message}`));
  page.setDefaultTimeout(12_000);
  await page.goto(`${url}?dev=1&quality=full`);
  await page.waitForSelector('.card img[src]');
  await states[name]?.(page);
  await page.addStyleTag({ content: '.dev, .dev-open { visibility: hidden; }' });
  await page.waitForTimeout(1600);
  await page.screenshot({ path: `.shots/${name}-${width}.png` });
  await page.close();
}

mkdirSync('.shots', { recursive: true });
await build({ logLevel: 'error' });
const server = await preview({ preview: { port: 4190 }, logLevel: 'error' });
const url = server.resolvedUrls?.local[0] ?? 'http://localhost:4190/';
const chrome = process.env.CHROME_PATH ?? '/usr/bin/google-chrome';
const browser = await chromium.launch({
  ...(existsSync(chrome) ? { executablePath: chrome } : {}),
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'],
});
// The large size is slow to draw here, so by default it covers only the states where layout can differ.
const alsoLarge = ['new-game', 'five-selected', 'ten-build', 'twenty-cars', 'drag', 'notebook'];
// `small` as the second argument takes the smallest supported window instead.
const jobs = process.argv[3] === 'small' ? Object.keys(states).filter(wanted).map((n) => [n, 1024, 640] as const) : Object.keys(states).filter(wanted).flatMap((n) => [
  [n, 1280, 720] as const,
  ...(process.argv[3] === 'large' || alsoLarge.includes(n) ? [[n, 1920, 1080] as const] : []),
]);
// Three pages at a time: software rendering is slow, and more would starve each other.
await Promise.all([0, 1, 2].map(async () => {
  for (let job = jobs.shift(); job; job = jobs.shift()) {
    const [name, width, height] = job;
    await shoot(browser, url, name, width, height).catch((e: unknown) => console.log(`${name}: ${String(e).slice(0, 300)}`));
  }
}));
await browser.close();
await server.close();
