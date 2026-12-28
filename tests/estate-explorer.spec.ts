import { test, expect, type Page } from '@playwright/test';

const INVESTMENT_PATH = '/inwestycje/sloneczna-polana-iv/';
const MODEL_LOAD_TIMEOUT_MS = 45_000;

const explorerIn = (page: Page) => page.locator('[data-estate-explorer]');
const modelIn = (page: Page) => page.locator('[data-estate-explorer], [data-house-walk]');

/** The model starts by itself only on machines with a graphics card, which CI doesn't have. */
async function startModel(page: Page, finalState: 'ready' | 'failed') {
  await page.evaluate(() => document.querySelector<HTMLElement>('[data-start-model]')!.click());
  await expect(modelIn(page)).toHaveAttribute('data-state', finalState, { timeout: MODEL_LOAD_TIMEOUT_MS });
}

test.describe('Estate explorer', () => {
  test('leads from the list through a house and floor plan into a room', async ({ page }) => {
    await page.goto(INVESTMENT_PATH);
    const explorer = explorerIn(page);

    await explorer.getByRole('button', { name: /^SP4/ }).first().click();
    await expect(page).toHaveURL(/#sp4$/);
    const house = page.getByRole('region', { name: 'Dom SP4' });
    await expect(house.getByRole('link', { name: 'Zapytaj o SP4' })).toBeVisible();

    await house.getByRole('button', { name: 'Zajrzyj do środka' }).click();
    const livingRoom = house.getByRole('button', { name: /^Salon z kuchnią/ }).first();
    await livingRoom.click();
    await expect(livingRoom).toHaveAttribute('aria-pressed', 'true');

    await house.getByRole('button', { name: 'Wszystkie domy' }).click();
    await expect(house).toBeHidden();
    await expect(page).toHaveURL(new RegExp(`${INVESTMENT_PATH}$`));
  });

  test('opens the house from a shared link', async ({ page }) => {
    await page.goto(`${INVESTMENT_PATH}#sp6`);
    await expect(page.getByRole('region', { name: 'Dom SP6' })).toBeVisible();
  });

  test('model loads, takes picks and lets visitors walk between rooms', async ({ page }) => {
    test.setTimeout(MODEL_LOAD_TIMEOUT_MS * 2);
    await page.goto(INVESTMENT_PATH);
    const explorer = explorerIn(page);
    await startModel(page, 'ready');

    await explorer.getByRole('button', { name: 'Dom SP1', exact: true }).click();
    await expect(page.getByRole('region', { name: 'Dom SP1' })).toBeVisible();
    await explorer.getByRole('button', { name: 'Piętro' }).click();
    await page.locator('.estate-room-label', { hasText: 'Pokój 1' }).click();
    await expect(page.locator('[data-room-title]')).toHaveText('Pokój 1');
    await explorer.getByRole('button', { name: 'Następne pomieszczenie' }).click();
    await expect(page.locator('[data-room-title]')).toHaveText('Pokój 2');
  });

  test('scrolling over the model scrolls the page', async ({ page }) => {
    test.setTimeout(MODEL_LOAD_TIMEOUT_MS * 2);
    await page.goto(INVESTMENT_PATH);
    await startModel(page, 'ready');
    await page.mouse.move(400, 400);
    await page.mouse.wheel(0, 400);
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(100);
  });

  test('without WebGL prices and plans stay available', async ({ page }) => {
    await page.addInitScript(() => {
      HTMLCanvasElement.prototype.getContext = () => null;
    });
    await page.goto(INVESTMENT_PATH);
    await startModel(page, 'failed');
    await explorerIn(page).getByRole('button', { name: /^SP1/ }).first().click();
    await page.getByRole('button', { name: 'Zajrzyj do środka' }).click();
    await expect(page.getByRole('group', { name: 'Parter domu SP1, rzut' })).toBeVisible();
  });
});

test.describe('House walk', () => {
  test('price list leads to a page where the floor plan steers the walk', async ({ page }) => {
    await page.goto(INVESTMENT_PATH);
    await page.getByRole('link', { name: 'Zobacz SP2' }).click();
    await expect(page.getByRole('heading', { name: 'Dom SP2', exact: true })).toBeVisible();

    const walk = page.getByRole('region', { name: 'Spacer po domu SP2' });
    const roomTitle = walk.locator('[data-room-title]');
    await expect(roomTitle).toHaveText('Salon z kuchnią');

    await walk.getByRole('button', { name: 'Piętro' }).click();
    const plan = walk.getByRole('group', { name: 'Piętro domu SP2, rzut' });
    await plan.getByRole('button', { name: /^Pokój 3/ }).click();
    await expect(roomTitle).toHaveText('Pokój 3');
  });

  test('picking a neighbouring house on the model opens its page', async ({ page }) => {
    test.setTimeout(MODEL_LOAD_TIMEOUT_MS * 2);
    await page.goto(`${INVESTMENT_PATH}sp3/`);
    await startModel(page, 'ready');
    await page.getByRole('button', { name: 'Parter', exact: true }).first().click();
    await page.getByRole('button', { name: 'Od ulicy' }).click();
    await page.getByRole('button', { name: 'Dom SP4', exact: true }).click();
    await expect(page).toHaveURL(/\/sp4\/$/);
    await expect(page.getByRole('heading', { name: 'Dom SP4', exact: true })).toBeVisible();
  });
});
