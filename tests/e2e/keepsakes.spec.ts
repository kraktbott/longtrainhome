import { expect, open, readSave, test, tool } from './helpers';

const TEST_SAVE = 'long-train-home.test-save';

test('a waving passenger hands over a tip', async ({ page }) => {
  await open(page, true);
  await tool(page, 'Ten for a trip');
  await tool(page, 'Someone waves');
  await page.getByTestId('wave').click();
  await expect(page.getByTestId('toast').filter({ hasText: 'with a tip of' })).toBeVisible();
  await expect(page.getByTestId('wave')).toBeHidden();
});

test('reaching the gate shows it, stamps it, and lets the train carry on', async ({ page }) => {
  await open(page, true);
  await tool(page, 'Twenty slots');
  await tool(page, 'Reach the gate');
  const gate = page.getByRole('dialog', { name: 'The Lantern Coast' });
  await expect(gate).toContainText('The line continues soon');
  // Notices wait for the gate to close instead of passing unseen behind it.
  await expect(page.getByTestId('toast')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(gate).toBeHidden();
  await expect(page.getByTestId('toast').filter({ hasText: 'stamps' })).toBeVisible();
  const { game } = await readSave(page, TEST_SAVE) as unknown as { game: { coins: number; stamps: string[]; goalReached: boolean } };
  expect(game.stamps).toContain('gate');
  expect(game.coins).toBeGreaterThanOrEqual(100_000_000);
  await expect(page.getByTestId('choose-route')).toBeVisible();
});

test('the notebook shows records and stamps, and makes a postcard to download or copy', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => undefined);
  await open(page, true);
  await tool(page, 'Dressed up');
  await page.keyboard.press('5');
  await page.getByRole('button', { name: 'Journey' }).click();
  await expect(page.getByTestId('journey')).toContainText('22 of 30');
  await page.getByRole('button', { name: 'Make a postcard' }).click();
  const card = page.getByRole('dialog', { name: 'Your postcard' });
  const picture = card.getByRole('img');
  // Turning a large picture into a file takes a while without a graphics card.
  await expect(picture).toHaveAttribute('alt', /10 cars/, { timeout: 20_000 });
  const size = await picture.evaluate(async (el: HTMLImageElement) => { await el.decode(); return [el.naturalWidth, el.naturalHeight]; });
  expect(size[0]).toBeGreaterThan(1600);
  // A blank or broken picture has almost no colors in it.
  const colors = await picture.evaluate((el: HTMLImageElement) => {
    const c = Object.assign(document.createElement('canvas'), { width: 60, height: 30 }).getContext('2d');
    c?.drawImage(el, 0, 0, 60, 30);
    return new Set(c?.getImageData(0, 0, 60, 30).data).size;
  });
  expect(colors).toBeGreaterThan(40);
  await card.getByRole('textbox').fill('Star');
  await page.keyboard.press('Enter');
  await expect(picture).toHaveAttribute('alt', /^Star/, { timeout: 20_000 });
  const download = page.waitForEvent('download');
  await card.getByRole('link', { name: 'Download' }).click();
  expect((await download).suggestedFilename()).toBe('star.png');
  await page.keyboard.press('Escape');
  await expect(card).toBeHidden();
  await page.getByRole('button', { name: /^Stamps/ }).click();
  await expect(page.getByTestId('stamps').locator('.got').filter({ hasText: 'Wish You Were Here' })).toBeVisible();
});

test('a damaged save falls back to the one from the last stop', async ({ page }) => {
  await open(page, true);
  await tool(page, 'Five cars');
  await tool(page, '120× speed');
  await page.getByTestId('choose-route').click();
  await page.getByTestId('set-off').first().click();
  await expect(page.getByTestId('arrival')).toBeVisible({ timeout: 15_000 });
  const backup = await page.evaluate((k) => localStorage.getItem(`${k}.backup`), TEST_SAVE);
  // Break the save before the next page reads it, as a crash halfway through writing would.
  await page.addInitScript(([key, copy]) => { localStorage.setItem(key ?? '', '{"version":3,"ga'); localStorage.setItem(`${key}.backup`, copy ?? ''); }, [TEST_SAVE, backup] as const);
  await page.reload();
  await expect(page.getByTestId('car')).toHaveCount(5);
  await expect(page.getByTestId('toast').first()).toContainText('damaged');
});
