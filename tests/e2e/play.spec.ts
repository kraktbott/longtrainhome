import { buy, cars, center, drag, expect, open, order, readSave, test, tool } from './helpers';

test('a new player buys a Tea Car, earns, and it survives a reload', async ({ page }) => {
  await open(page);
  await expect(page.getByTestId('hint')).toContainText('Tea Car');
  await expect(page.getByTestId('coins')).toHaveText('30');
  await buy(page, 'Tea Car').click();
  await expect(cars(page)).toHaveCount(1);
  await expect(page.getByTestId('rate')).toHaveText('1/s');
  await expect(page.getByTestId('coins')).not.toHaveText('0');
  await page.reload();
  await expect(cars(page)).toHaveCount(1);
  expect((await readSave(page)).version).toBe(4);
});

test('dragging a car shows what every slot is worth, then moves it, and undo puts it back', async ({ page }) => {
  await open(page, true);
  await tool(page, 'Five cars');
  await expect.poll(() => order(page)).toEqual(['greenhouse', 'tea', 'library', 'sleeper', 'bakery']);
  const rate = await page.getByTestId('rate').textContent();
  const target = await center(cars(page).nth(4));
  await drag(page, cars(page).nth(1), target, false);
  await expect(page.getByTestId('drop-label')).toHaveCount(5);
  await expect(page.locator('[data-testid=drop-label][data-index="1"]')).toHaveText('±0');
  await expect(page.locator('.drop-label.over')).toHaveAttribute('data-index', '4');
  await expect(page.locator('.drop-label.over')).toContainText('−');
  await page.mouse.up();
  await expect.poll(() => order(page)).toEqual(['greenhouse', 'library', 'sleeper', 'bakery', 'tea']);
  await expect(page.getByTestId('rate')).not.toHaveText(rate ?? '');
  await page.keyboard.press('Control+z');
  await expect.poll(() => order(page)).toEqual(['greenhouse', 'tea', 'library', 'sleeper', 'bakery']);
  await expect(page.getByTestId('rate')).toHaveText(rate ?? '');
});

test('Escape cancels a drag', async ({ page }) => {
  await open(page, true);
  await tool(page, 'Five cars');
  const before = await order(page);
  await drag(page, cars(page).nth(1), await center(cars(page).nth(3)), false);
  await page.keyboard.press('Escape');
  await page.mouse.up();
  await expect(page.getByTestId('drop-label')).toHaveCount(0);
  expect(await order(page)).toEqual(before);
});

test('letting go outside the window, or resizing, cancels a drag', async ({ page }) => {
  await open(page, true);
  await tool(page, 'Five cars');
  const before = await order(page);
  await drag(page, cars(page).nth(1), { x: -40, y: 200 });
  // Firefox only tells the page once the mouse comes back with no button held.
  await page.mouse.move(300, 200);
  await expect(page.getByTestId('drop-label')).toHaveCount(0);
  expect(await order(page)).toEqual(before);
  await drag(page, cars(page).nth(1), await center(cars(page).nth(3)), false);
  await page.setViewportSize({ width: 1100, height: 700 });
  await expect(page.getByTestId('drop-label')).toHaveCount(0);
  await page.mouse.up();
  expect(await order(page)).toEqual(before);
});

test('a release the page never hears about still ends the drag', async ({ page }) => {
  await open(page, true);
  await tool(page, 'Five cars');
  const before = await order(page);
  await drag(page, cars(page).nth(1), await center(cars(page).nth(3)), false);
  await expect(page.getByTestId('drop-label').first()).toBeVisible();
  await page.evaluate(() => window.dispatchEvent(new PointerEvent('pointermove', { isPrimary: true, pointerType: 'mouse', buttons: 0, clientX: 300, clientY: 200 })));
  await expect(page.getByTestId('drop-label')).toHaveCount(0);
  await page.mouse.up();
  expect(await order(page)).toEqual(before);
});

test('a long train says how many cars are out of view', async ({ page }) => {
  await open(page, true);
  await tool(page, 'Twenty slots');
  const more = page.getByRole('button', { name: /more cars toward the back/ });
  await expect(more).toBeVisible();
  await page.getByRole('button', { name: 'Whole train' }).click();
  await expect(more).toBeHidden();
});

test('storing, then swapping back onto a full train', async ({ page }) => {
  await open(page, true);
  await tool(page, 'All ten, to arrange');
  await drag(page, cars(page).first(), { x: 500, y: 680 });
  await expect(cars(page)).toHaveCount(9);
  await buy(page, 'Bakery').click();
  await expect(cars(page)).toHaveCount(10);
  await page.keyboard.press('2');
  const stored = page.locator('[data-stored]');
  await expect(stored).toHaveCount(1);
  const target = await center(cars(page).nth(1));
  await drag(page, stored.locator('img'), target, false);
  await expect(page.locator('.drop-label.over')).toContainText('swaps with');
  await page.mouse.up();
  await expect(cars(page)).toHaveCount(10);
  expect((await order(page))[1]).toBe('tea');
  await expect(stored).toHaveCount(1);
});

test('buying by dragging from the shop places the car where it is dropped', async ({ page }) => {
  await open(page, true);
  await tool(page, 'Five cars');
  await tool(page, '+1M');
  await drag(page, page.locator('.card[data-kind=guard] img'), await center(cars(page).nth(2)));
  await expect.poll(() => order(page)).toEqual(['greenhouse', 'tea', 'guard', 'library', 'sleeper', 'bakery']);
});

test('a full trip pays cargo, unlocks a car, and a neighbor bonus is explained', async ({ page }) => {
  await open(page, true);
  await buy(page, 'Tea Car').click();
  await tool(page, '+1K coins');
  await buy(page, 'Sleeper').click();
  await page.getByTestId('choose-route').click();
  await page.getByTestId('set-off').first().click();
  await expect(page.getByTestId('trip')).toContainText('Greenhouse');
  await tool(page, '60× speed');
  await expect(page.getByTestId('arrival')).toContainText('Stop 1', { timeout: 15_000 });
  await expect(page.getByTestId('arrival')).toContainText('Window Boxes');
  await tool(page, '1× speed');
  await buy(page, 'Greenhouse').click();
  await expect(page.getByTestId('link')).toHaveCount(0);
  await cars(page).nth(2).click();
  await page.keyboard.press('Shift+ArrowRight');
  await expect.poll(() => order(page)).toEqual(['tea', 'greenhouse', 'sleeper']);
  await expect(page.getByTestId('link')).toContainText('Fresh ingredients');
  await expect(page.getByTestId('car-panel')).toContainText('Fresh ingredients');
});

test('finding a secret pair shows its moment and fills the notebook', async ({ page }) => {
  await open(page, true);
  await tool(page, 'All ten, to arrange');
  await page.keyboard.press('5');
  await expect(page.getByTestId('notebook')).toContainText('???');
  const tea = page.locator('[data-testid=car][data-kind=tea]');
  await tea.click();
  const found = page.getByTestId('discovery');
  for (let i = 0; i < 9 && !(await found.isVisible()); i += 1) await page.keyboard.press('Shift+ArrowLeft');
  await expect(found).toContainText('Reading Nook');
  await expect(page.getByTestId('notebook')).toContainText('Reading Nook');
});

test('upgrades and slots', async ({ page }) => {
  await open(page, true);
  await tool(page, 'Five cars');
  await tool(page, '+1M');
  await cars(page).nth(1).click();
  const panel = page.getByTestId('car-panel');
  await expect(panel).toContainText('Level 12');
  await panel.getByRole('button', { name: /^Upgrade \+1\D/ }).click();
  await expect(panel).toContainText('Level 13');
  await panel.getByRole('button', { name: /^Upgrade \+10/ }).click();
  await expect(panel).toContainText('Level 23');
  await page.keyboard.press('u');
  await page.keyboard.press('u');
  await expect(page.getByTestId('toast').first()).toContainText('Level 25');
  await page.keyboard.press('Escape');
  // A slot is only for sale once the train is full.
  await expect(page.getByRole('button', { name: /^Buy an extra slot/ })).toBeDisabled();
  await buy(page, 'Tea Car').click();
  await page.getByRole('button', { name: /^Buy an extra slot/ }).click();
  await expect(page.getByTestId('build')).toContainText('Fill the empty one first');
});
