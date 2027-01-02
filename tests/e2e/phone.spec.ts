import type { Page } from '@playwright/test';
import { buy, cars, center, expect, open, order, test, tool } from './helpers';

// A phone held upright. Gestures go through the browser's own touch handling, so scrolling is real too.
test.use({ viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true });

type Point = { x: number; y: number };

async function finger(page: Page, from: Point, to: Point, hold = 0): Promise<void> {
  test.skip(process.env.BROWSER === 'webkit', 'Only Chromium can be sent raw touches');
  const cdp = await page.context().newCDPSession(page);
  const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', p?: Point) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: p ? [p] : [] });
  await send('touchStart', from);
  if (hold) await page.waitForTimeout(hold);
  for (let i = 1; i <= 8; i += 1) {
    await send('touchMove', { x: from.x + ((to.x - from.x) * i) / 8, y: from.y + ((to.y - from.y) * i) / 8 });
    await page.waitForTimeout(16);
  }
  await send('touchEnd');
}

const tab = (page: Page, name: string) => page.locator('.tab', { hasText: name });
const hideTools = (page: Page) => page.getByTestId('dev').evaluate((el) => { el.style.visibility = 'hidden'; });
const fiveCars = async (page: Page) => {
  await open(page, true);
  await tool(page, 'Five cars');
  await hideTools(page);
};

test('a new player can buy, upgrade, and set off by tapping', async ({ page }) => {
  await open(page);
  await buy(page, 'Tea Car').tap();
  await expect(cars(page)).toHaveCount(1);
  await center(cars(page).first());
  await cars(page).first().tap();
  await expect(page.getByTestId('car-panel')).toContainText('Level 1');
  await page.getByRole('button', { name: 'Close' }).tap();
  await expect(page.getByTestId('car-panel')).toBeHidden();
});

test('a trip can be chosen by tapping', async ({ page }) => {
  await fiveCars(page);
  await page.getByTestId('choose-route').tap();
  await page.getByTestId('set-off').first().tap();
  await expect(page.getByTestId('trip')).toContainText('Stop 5 in');
});

test('swiping across the cars looks along the train without moving one', async ({ page }) => {
  await fiveCars(page);
  const before = await order(page);
  const car = cars(page).first();
  const start = await center(car);
  await finger(page, start, { x: start.x + 120, y: start.y + 8 });
  const after = await center(car);
  expect(after.x).toBeGreaterThan(start.x + 40);
  expect(await order(page)).toEqual(before);
  await expect(page.getByTestId('car-panel')).toBeHidden();
});

test('a stutter as a swipe begins does not turn it into a hold', async ({ page }) => {
  await fiveCars(page);
  const before = await order(page);
  const start = await center(cars(page).first());
  await page.evaluate(() => window.addEventListener('pointerdown', () => requestAnimationFrame(() => {
    const until = performance.now() + 400;
    while (performance.now() < until);
  }), { once: true }));
  await finger(page, start, { x: start.x + 120, y: start.y + 8 });
  await expect.poll(async () => (await center(cars(page).first())).x).toBeGreaterThan(start.x + 40);
  expect(await order(page)).toEqual(before);
});

test('holding a car lifts it, and it can be moved or stored', async ({ page }) => {
  await fiveCars(page);
  const before = await order(page);
  const first = await center(cars(page).nth(0));
  const second = await center(cars(page).nth(1));
  await finger(page, first, { x: second.x, y: second.y - 10 }, 450);
  expect(await order(page)).toEqual([before[1], before[0], ...before.slice(2)]);
  await finger(page, await center(cars(page).nth(0)), { x: 190, y: 640 }, 450);
  await expect(cars(page)).toHaveCount(before.length - 1);
});

test('swiping the shop scrolls it, and pulling a card up puts that car on the train', async ({ page }) => {
  await fiveCars(page);
  const tea = page.locator('.card[data-kind=tea]');
  const start = await center(tea);
  await finger(page, { x: start.x + 60, y: start.y - 30 }, { x: start.x - 90, y: start.y - 30 });
  await expect.poll(() => page.getByTestId('build').evaluate((el) => el.scrollLeft)).toBeGreaterThan(40);
  await expect(cars(page)).toHaveCount(5);
  const bakery = await center(page.locator('.card[data-kind=greenhouse]'));
  const front = await center(cars(page).first());
  await finger(page, { x: bakery.x, y: bakery.y - 30 }, { x: front.x, y: front.y });
  await expect(cars(page)).toHaveCount(6);
});

for (const [width, height] of [[360, 560], [390, 664], [667, 331], [844, 390], [820, 1106]] as const) {
  test(`everything fits at ${width} by ${height}`, async ({ page }) => {
    await fiveCars(page);
    await page.setViewportSize({ width, height });
    const fits = async (selector: string) => {
      await expect(page.locator(selector).first()).toBeVisible();
      // Panels slide in, so measure them once they have arrived. The glow on the route button never ends.
      await page.locator(selector).evaluateAll((list) => Promise.all(list.flatMap((el) => el.getAnimations())
        .filter((a) => a.effect?.getTiming().iterations !== Infinity).map((a) => a.finished)));
      for (const box of await page.locator(selector).evaluateAll((list) => list.map((el) => el.getBoundingClientRect().toJSON() as DOMRect))) {
        expect(box.left, selector).toBeGreaterThanOrEqual(0);
        expect(box.top, selector).toBeGreaterThanOrEqual(0);
        expect(box.right, selector).toBeLessThanOrEqual(width + 1);
        expect(box.bottom, selector).toBeLessThanOrEqual(height + 1);
      }
    };
    await fits('.tab:not(.zoom), .purse, .trip, .round');
    await fits('.tray-panel'); // Build, which starts open.
    for (const name of ['Storage', 'Decorate', 'Finds', 'Notebook']) {
      await tab(page, name).tap();
      await fits('.tray-panel');
    }
    for (const name of [/^Journey/, /^Stamps/]) {
      await page.getByRole('button', { name }).tap();
      await fits('.tray-panel');
      // Pages scroll up and down, never sideways.
      expect(await page.locator('.tray-panel').evaluate((el) => el.scrollWidth - el.clientWidth), String(name)).toBeLessThanOrEqual(1);
    }
    await tab(page, 'Notebook').tap();
    await center(cars(page).first());
    await cars(page).first().tap();
    await fits('.car-panel');
    await page.getByRole('button', { name: 'Close' }).tap();
    await page.getByTestId('choose-route').tap();
    await fits('.routes');
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Settings' }).tap();
    await fits('.dialog');
  });
}
