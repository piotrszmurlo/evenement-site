import { test, expect, type Page } from '@playwright/test';

const INVESTMENT_PATH = '/inwestycje/sloneczna-polana-iv/';
const MODEL_LOAD_TIMEOUT_MS = 45_000;

const explorerIn = (page: Page) => page.locator('[data-estate-explorer]');

/** The model starts by itself only on machines with a graphics card, which CI doesn't have. */
async function startModel(page: Page, finalState: 'ready' | 'failed') {
  await page.evaluate(() => document.querySelector<HTMLElement>('[data-start-model]')!.click());
  await expect(explorerIn(page)).toHaveAttribute('data-state', finalState, { timeout: MODEL_LOAD_TIMEOUT_MS });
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

  test('opens a house from the price list and scrolls back to the model', async ({ page }) => {
    await page.goto(INVESTMENT_PATH);
    await page.getByRole('button', { name: 'Pokaż SP2 w 3D' }).click();
    await expect(page.getByRole('region', { name: 'Dom SP2' })).toBeInViewport();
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
