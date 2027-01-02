import { cars, center, expect, open, order, readSave, test, tool } from './helpers';

const TEST_SAVE = 'long-train-home.test-save';

test('a seasoned car chooses a specialty, and can change it at a stop', async ({ page }) => {
  await open(page, true);
  await tool(page, 'Ten for a trip');
  await expect(page.getByTestId('hint')).toContainText('ready for a specialty');
  const waiting = await page.getByTestId('chooser').count();
  await page.getByTestId('chooser').first().click();
  const panel = page.getByTestId('specialties');
  await expect(panel).toContainText('Bedtime Cocoa');
  // Everything a player needs to decide fits without scrolling.
  expect(await page.getByTestId('car-panel').evaluate((el) => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(1);
  await panel.getByRole('button', { name: /^Tea Trolley/ }).click();
  await expect(panel).toContainText('Gives both neighbors');
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('chooser')).toHaveCount(waiting - 1);
  await page.locator('[data-testid=car][data-kind=greenhouse]').click();
  await expect(page.getByTestId('car-panel')).toContainText('from the Tea Car');
  await page.locator('[data-testid=car][data-kind=tea]').click();
  await panel.getByRole('button', { name: 'Change' }).click();
  await panel.getByRole('button', { name: /^Bedtime Cocoa/ }).click();
  await expect.poll(async () => JSON.stringify((await readSave(page, TEST_SAVE)).game)).toContain('"specialty":"cocoa"');
  await page.keyboard.press('Escape');
  await page.getByTestId('choose-route').click();
  await page.getByTestId('set-off').first().click();
  await page.locator('[data-testid=car][data-kind=tea]').click();
  await expect(panel.getByRole('button', { name: 'Change at a stop' })).toBeDisabled();
});

test('a request is served by rearranging, paid on arrival, and the train goes back with one click', async ({ page }) => {
  await open(page, true);
  await tool(page, 'Ten for a trip');
  await tool(page, 'Ask for a parade');
  const before = await order(page);
  await page.getByTestId('choose-route').click();
  await expect(page.getByTestId('wish')).toContainText('two Lively cars at the front');
  await page.getByTestId('set-off').first().click();
  const ask = page.getByTestId('ask');
  await expect(ask).toContainText('0 of 2');
  await page.keyboard.press('a');
  for (const kind of ['workshop', 'music']) {
    const from = await center(page.locator(`[data-testid=car][data-kind=${kind}]`));
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(from.x + 30, from.y - 10, { steps: 3 });
    const front = await center(cars(page).first());
    await page.mouse.move(front.x + 30, front.y, { steps: 6 });
    await page.mouse.up();
    await expect.poll(async () => (await order(page))[0]).toBe(kind);
  }
  await expect(ask).toContainText('ready');
  await tool(page, '60× speed');
  const arrival = page.getByTestId('arrival');
  await expect(arrival).toBeVisible({ timeout: 15_000 });
  await tool(page, '1× speed');
  await expect(page.getByTestId('served')).toContainText('for Station Parade');
  // Closing the card keeps the way back open.
  await arrival.getByRole('button', { name: 'Close' }).click();
  await page.getByTestId('put-back').click();
  await expect.poll(() => order(page)).toEqual(before);
  await expect(page.getByTestId('put-back')).toBeHidden();
});
