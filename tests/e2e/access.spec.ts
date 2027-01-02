import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { cars, expect, open, order, test, tool } from './helpers';

const problems = async (page: Page): Promise<string[]> => {
  const { violations } = await new AxeBuilder({ page }).exclude('.dev').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  return violations.map((v) => `${v.id}: ${v.nodes.map((n) => `${n.target.join(' ')} ${n.any[0]?.message ?? ''}`).join(' | ')}`);
};

test('every panel passes an accessibility check', async ({ page }) => {
  await open(page, true);
  await tool(page, 'Dressed up');
  await page.addStyleTag({ content: '*, *::before { animation: none !important; transition: none !important; }' });
  for (const key of ['1', '2', '3', '4', '5']) {
    if (key !== '1') await page.keyboard.press(key);
    expect(await problems(page), `tab ${key}`).toEqual([]);
  }
  for (const name of [/^Specialties/, /^Journey/, /^Stamps/]) {
    await page.getByRole('button', { name }).click();
    expect(await problems(page), String(name)).toEqual([]);
  }
  await cars(page).nth(2).click();
  expect(await problems(page), 'car panel').toEqual([]);
  await tool(page, 'Ask for a parade');
  await page.keyboard.press('Escape');
  await page.getByTestId('choose-route').click();
  expect(await problems(page), 'routes').toEqual([]);
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Settings' }).click();
  expect(await problems(page), 'settings').toEqual([]);
  await page.keyboard.press('Escape');
  await page.getByTestId('choose-route').click();
  await page.getByTestId('set-off').first().click();
  await expect(page.getByTestId('ask')).toBeVisible();
  expect(await problems(page), 'a request under way').toEqual([]);
});

test('the whole loop works with only a keyboard', async ({ page }) => {
  await open(page, true);
  await tool(page, 'Five cars');
  await page.evaluate(() => (document.activeElement as HTMLElement).blur());
  const before = await order(page);
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowLeft');
  await expect(page.getByTestId('car-panel')).toBeVisible();
  await page.keyboard.press('Shift+ArrowLeft');
  expect(await order(page)).not.toEqual(before);
  await page.keyboard.press('Control+z');
  expect(await order(page)).toEqual(before);
  await page.keyboard.press('u');
  await expect(page.getByTestId('car-panel')).toContainText('Level 13');
  await page.keyboard.press('Escape');
  await page.keyboard.press('Space');
  const setOff = page.getByTestId('set-off').first();
  for (let i = 0; i < 60 && !(await setOff.evaluate((el) => el === document.activeElement)); i += 1) await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('trip')).toContainText('Stop 5 in');
});

test('Tab stays inside an open dialog', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: 'Settings' }).click();
  const dialog = page.getByRole('dialog', { name: 'Settings' });
  for (let i = 0; i < 16; i += 1) {
    await page.keyboard.press('Tab');
    expect(await dialog.evaluate((el) => el.contains(document.activeElement))).toBe(true);
  }
});

test('light graphics can be chosen and are remembered', async ({ page }) => {
  await page.goto('./');
  await expect(page.locator('html')).toHaveAttribute('data-quality', /full|low/, { timeout: 20_000 });
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByLabel('Graphics').selectOption('light');
  await expect(page.locator('html')).toHaveAttribute('data-quality', 'low');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-quality', 'low', { timeout: 20_000 });
});

test('shortcuts leave things behind a dialog alone', async ({ page }) => {
  await open(page, true);
  await tool(page, 'Five cars');
  await page.getByRole('button', { name: 'Settings' }).click();
  const settings = page.getByRole('dialog', { name: 'Settings' });
  await expect(settings).toBeFocused();
  for (const key of ['Space', '3', 'u', 'ArrowLeft']) await page.keyboard.press(key);
  await expect(page.getByTestId('routes')).toBeHidden();
  await page.keyboard.press('Escape');
  await expect(settings).toBeHidden();
  await expect(page.getByTestId('build')).toBeVisible();
  await expect(page.getByTestId('car-panel')).toBeHidden();
});

test('opening the routes moves the keyboard there', async ({ page }) => {
  await open(page, true);
  await tool(page, 'Five cars');
  await page.keyboard.press('Space');
  await expect(page.getByTestId('routes')).toBeFocused();
});

for (const [width, height] of [[700, 600], [800, 600], [1000, 600], [1100, 720], [1280, 720]] as const) {
  test(`panels leave the train in view at ${width} by ${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await open(page, true);
    await tool(page, 'Five cars');
    for (const name of ['Storage', 'Decorate', 'Finds', 'Notebook', 'Build']) {
      await page.locator('.tab', { hasText: name }).click();
      await expect.poll(async () => {
        const panel = await page.locator('.tray-panel').boundingBox();
        const car = await cars(page).first().boundingBox();
        return (panel?.y ?? 0) - ((car?.y ?? 0) + (car?.height ?? 0));
      }, { message: name }).toBeGreaterThanOrEqual(-4);
    }
  });
}
