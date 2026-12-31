import { expect, test as base, type Locator, type Page } from '@playwright/test';

/** Every test fails if the page logs an error. */
export const test = base.extend<{ noErrors: undefined }>({
  noErrors: [async ({ page }, use) => {
    const errors: string[] = [];
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    page.on('pageerror', (e) => errors.push(e.message));
    await use(undefined);
    expect(errors).toEqual([]);
  }, { auto: true }],
});
export { expect };

export const REAL_KEY = 'long-train-home.save';

export async function open(page: Page, dev = false): Promise<void> {
  await page.goto(`./?quality=low${dev ? '&dev=1' : ''}`);
  // Shared CI machines draw in software, so starting several games at once can be slow.
  await expect(page.locator('#stage canvas')).toBeVisible({ timeout: 20_000 });
}

export const tool = (page: Page, name: string) => page.getByTestId('dev').getByRole('button', { name, exact: true }).click();
export const cars = (page: Page): Locator => page.getByTestId('car');
export const order = (page: Page) => cars(page).evaluateAll((list) => list.map((c) => c.getAttribute('data-kind')));
export const buy = (page: Page, name: string) => page.getByRole('button', { name: new RegExp(`^Buy ${name}`) });

/** Waits until something has held still for several drawn frames, then returns its center. */
export async function center(target: Locator): Promise<{ x: number; y: number }> {
  const page = target.page();
  let last = -1;
  let still = 0;
  for (let i = 0; i < 80; i += 1) {
    const box = await target.boundingBox();
    if (box) {
      const x = box.x + box.width / 2;
      still = Math.abs(x - last) < 0.4 ? still + 1 : 0;
      if (still >= 4) return { x, y: box.y + box.height / 2 };
      last = x;
    }
    // Two real frames, however slowly this machine draws them.
    await page.evaluate(() => new Promise<void>((done) => { requestAnimationFrame(() => requestAnimationFrame(() => done())); }));
  }
  throw new Error('It never stopped moving');
}

export async function drag(page: Page, from: Locator, to: { x: number; y: number }, release = true): Promise<void> {
  const start = await center(from);
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move((start.x + to.x) / 2, (start.y + to.y) / 2, { steps: 3 });
  await page.mouse.move(to.x, to.y, { steps: 3 });
  if (release) await page.mouse.up();
}

export const readSave = (page: Page, key = REAL_KEY) => page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? 'null') as {
  version: number; game: { coins: number; stops: number; lastSeen: number; train: { kind: string; level: number }[] };
}, key);
