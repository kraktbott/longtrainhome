import { readFileSync } from 'node:fs';
import { buy, cars, expect, open, readSave, REAL_KEY, test, tool } from './helpers';

const released = readFileSync('tests/saves/v1-milestone1.json', 'utf8');
const agedSave = (hoursAgo: number): string => {
  const save = JSON.parse(released) as { game: { lastSeen: number } };
  save.game.lastSeen = Date.now() - hoursAgo * 3_600_000;
  return JSON.stringify(save);
};
const putSave = (text: string) => `if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.setItem('${REAL_KEY}', ${JSON.stringify(text)}); }`;

test('coming back after ten hours pays for eight, once', async ({ page }) => {
  await page.addInitScript(putSave(agedSave(10)));
  await open(page);
  const welcome = page.getByRole('dialog', { name: 'Welcome back' });
  await expect(welcome).toContainText('10 hours');
  await expect(welcome).toContainText('first 8 hours');
  await page.keyboard.press('Escape');
  await expect(welcome).toBeHidden();
  await page.reload();
  await expect(cars(page)).toHaveCount(6);
  await expect(welcome).toBeHidden();
});

test('a save from the future clock neither pays nor breaks', async ({ page }) => {
  await page.addInitScript(putSave(agedSave(-48)));
  await open(page);
  await expect(cars(page)).toHaveCount(6);
  await expect(page.getByRole('dialog')).toBeHidden();
});

test('a damaged save is kept and explained', async ({ page }) => {
  await page.addInitScript(putSave('{broken'));
  await open(page);
  await expect(page.getByTestId('toast')).toContainText('could not be read');
  expect(await page.evaluate((k) => localStorage.getItem(`${k}.damaged`), REAL_KEY)).toBe('{broken');
});

test('export, reset, and import', async ({ page }) => {
  await open(page);
  await buy(page, 'Tea Car').click();
  await page.getByRole('button', { name: 'Settings' }).click();
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Export save' }).click()]);
  const text = readFileSync(await download.path(), 'utf8');
  await page.getByRole('button', { name: 'Reset…' }).click();
  await page.getByRole('button', { name: 'Yes, erase this train' }).click();
  await expect(cars(page)).toHaveCount(0);
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByLabel('Or paste a save here').fill('nonsense');
  await page.getByRole('button', { name: 'Import pasted save' }).click();
  await expect(page.getByRole('dialog')).toContainText('not a Long Train Home save');
  await page.getByLabel('Or paste a save here').fill(text);
  await page.getByRole('button', { name: 'Import pasted save' }).click();
  await expect(cars(page)).toHaveCount(1);
});

test('test tools use a separate save', async ({ page }) => {
  await open(page);
  await buy(page, 'Tea Car').click();
  await open(page, true);
  await expect(cars(page)).toHaveCount(0);
  await tool(page, 'Twenty slots');
  await expect(cars(page)).toHaveCount(20);
  expect((await readSave(page)).game.train).toHaveLength(1);
});

test('a second window pauses the first instead of overwriting it', async ({ page, context }) => {
  await open(page);
  const second = await context.newPage();
  await open(second);
  await buy(second, 'Tea Car').click();
  await expect(page.getByRole('dialog', { name: 'Playing in another window' })).toBeVisible();
  await page.getByRole('button', { name: 'Play here instead' }).click();
  await expect(cars(page)).toHaveCount(1);
});
