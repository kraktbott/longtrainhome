// Screenshots of key states into .shots/. Pass part of a name to take only those: npm run shots -- drag
import { existsSync, mkdirSync } from 'node:fs';
import { chromium, type Browser, type Page } from '@playwright/test';
import { build, preview } from 'vite';

const only = process.argv[2] ?? '';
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

const states: Record<string, (page: Page) => Promise<unknown>> = {
  'new-game': async () => undefined,
  'first-car': (p) => p.getByRole('button', { name: /^Buy Tea Car/ }).click(),
  'five-cars': async (p) => { await press('Five cars')(p); await p.keyboard.press('Escape'); },
  'five-selected': async (p) => { await press('Five cars')(p); await p.waitForTimeout(500); await car(p, 'tea').click(); },
  'five-hover': async (p) => { await press('Five cars')(p); await p.waitForTimeout(500); await car(p, 'greenhouse').hover(); },
  'five-build': async (p) => { await press('Five cars')(p); await openTab(p, 'Build'); },
  drag: async (p) => { await press('Five cars')(p); await p.waitForTimeout(700); await hold(p, 'tea', -260); },
  'ten-cars': press('All ten, to arrange'),
  'ten-build': async (p) => { await press('All ten, to arrange')(p); await openTab(p, 'Build'); },
  'twenty-cars': async (p) => { await press('Twenty slots')(p); await p.keyboard.press('Escape'); },
  'twenty-whole': async (p) => { await press('Twenty slots')(p); await press('Whole train')(p); },
  'twenty-drag': async (p) => { await press('Twenty slots')(p); await press('Whole train')(p); await p.waitForTimeout(900); await hold(p, 'music', -200); },
  notebook: async (p) => { await press('Five cars')(p); await p.keyboard.press('3'); },
  storage: async (p) => { await press('Five cars')(p); await p.waitForTimeout(500); await car(p, 'tea').click(); await press('Store')(p); await p.keyboard.press('2'); },
  welcome: async (p) => { await press('Five cars')(p); await press('Away 8 hours')(p); },
  settings: (p) => p.getByRole('button', { name: 'Settings' }).click(),
  discovery: async (p) => { await press('Five cars')(p); await p.waitForTimeout(500); await car(p, 'tea').click(); await p.keyboard.press('Shift+ArrowLeft'); },
};

async function shoot(browser: Browser, url: string, name: string, width: number, height: number): Promise<void> {
  const page = await browser.newPage({ viewport: { width, height } });
  page.on('console', (m) => m.type() === 'error' && console.log(`${name}: ${m.text()}`));
  page.on('pageerror', (e) => console.log(`${name}: ${e.message}`));
  await page.goto(`${url}?dev=1`);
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
const jobs = Object.keys(states).filter((n) => n.includes(only)).flatMap((n) => [
  [n, 1280, 720] as const,
  ...(only || alsoLarge.includes(n) ? [[n, 1920, 1080] as const] : []),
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
