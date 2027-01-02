import { cars, expect, open, readSave, test, tool } from './helpers';

const TEST_SAVE = 'long-train-home.test-save';
const tab = (page: Parameters<typeof open>[0], name: string) => page.locator('.tab', { hasText: name }).click();

test('route cards show the risk, mark the targets, and shuffle once', async ({ page }) => {
  await open(page, true);
  await tool(page, 'Five cars');
  await page.getByTestId('choose-route').click();
  const routes = page.getByTestId('route');
  await expect(routes).toHaveCount(3);
  await expect(routes.nth(0)).toContainText('No danger');
  await expect(routes.nth(2)).toContainText('Likely loss');
  await routes.nth(2).hover();
  await expect(page.locator('.car-hit.target').first()).toBeVisible();
  await page.getByRole('button', { name: 'Shuffle once' }).click();
  await expect(page.getByRole('button', { name: 'Already shuffled' })).toBeDisabled();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('routes')).toBeHidden();
});

test('an encounter plays out and its result reaches the arrival card', async ({ page }) => {
  await open(page, true);
  await tool(page, 'Ten for a trip');
  await tool(page, 'Meet bandits');
  await expect(page.getByTestId('encounter')).toContainText('Sky Bandits');
  await expect(page.locator('.car-hit.target')).toHaveCount(2);
  await tool(page, '60× speed');
  await expect(page.getByTestId('arrival')).toContainText('Stop 17', { timeout: 15_000 });
  await expect(page.getByTestId('arrival')).toContainText('from cargo');
  await expect(page.getByTestId('arrival').locator('.found')).toBeVisible();
});

test('decorating a car raises charm, costs coins once, and survives a reload', async ({ page }) => {
  await open(page, true);
  await tool(page, 'Five cars');
  await tool(page, 'All finds');
  await tab(page, 'Decorate');
  await cars(page).nth(1).click();
  const panel = page.getByTestId('decorate');
  await expect(panel).toContainText('First coat');
  await panel.getByRole('button', { name: 'Plum paint' }).click();
  await expect(panel).toContainText('Changes are free');
  await panel.getByRole('button', { name: /^Snow Globe/ }).click();
  await expect(page.getByTestId('charm')).toContainText('6');
  await panel.getByLabel('Name').fill('Aunt Violet');
  await page.keyboard.press('Enter');
  await expect(panel).toContainText('Aunt Violet');
  await panel.getByRole('button', { name: 'Copy look to all' }).click();
  await expect(page.getByTestId('charm')).toContainText('30');
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByTestId('charm')).toContainText('6');
  await panel.getByRole('button', { name: 'Copy look to all' }).click();
  await page.reload();
  await expect(page.getByTestId('charm')).toContainText('30');
  await expect(page.getByRole('button', { name: /^Aunt Violet, Tea Car/ })).toBeVisible();
});

test('a trinket rides in a car and lifts its earnings', async ({ page }) => {
  await open(page, true);
  await tool(page, 'Five cars');
  await tool(page, 'All finds');
  await tab(page, 'Finds');
  const panel = page.getByTestId('finds');
  await panel.getByRole('button', { name: /^Brass Teapot/ }).click();
  await panel.getByLabel('Riding in').selectOption({ label: 'Tea Car, car 2' });
  await cars(page).nth(1).click();
  await expect(page.getByTestId('car-panel')).toContainText('Brass Teapot');
  await expect(page.getByTestId('car-panel')).toContainText('+10%');
  await panel.getByRole('button', { name: /^Retired Conductor/ }).click();
  await panel.getByRole('button', { name: 'Welcome aboard' }).click();
  await expect(panel).toContainText('1 of 1 seats taken');
});

test('volume settings are remembered', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByLabel('Music').fill('0');
  await page.reload();
  await page.getByRole('button', { name: 'Settings' }).click();
  await expect(page.getByLabel('Music')).toHaveValue('0');
});

test('a train from the first release keeps everything', async ({ page }) => {
  const { readFileSync, readdirSync } = await import('node:fs');
  const file = readdirSync('tests/saves').find((f) => f.includes('1')) ?? '';
  const old = readFileSync(`tests/saves/${file}`, 'utf8');
  await page.addInitScript(([key, text]) => { if (!localStorage.getItem(key ?? '')) localStorage.setItem(key ?? '', text ?? ''); }, [TEST_SAVE, old]);
  await open(page, true);
  const before = (JSON.parse(old) as { game: { train: unknown[] } }).game.train.length;
  await expect(cars(page)).toHaveCount(before);
  await expect.poll(async () => (await readSave(page, TEST_SAVE)).version).toBe(4);
});

test('Space opens the routes even right after a purchase, without buying again', async ({ page }) => {
  await open(page, true);
  await tool(page, 'Five cars');
  await page.getByRole('button', { name: /^Buy Tea Car/ }).click();
  await expect(cars(page)).toHaveCount(6);
  await page.keyboard.press('Space');
  await expect(page.getByTestId('routes')).toBeVisible();
  await expect(cars(page)).toHaveCount(6);
  expect((await readSave(page, TEST_SAVE)).game.train).toHaveLength(6);
});
