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
  test('shows each house once and leads from the list to its page', async ({ page }) => {
    await page.goto(INVESTMENT_PATH);
    const explorer = explorerIn(page);

    await expect(explorer.getByText('776 100 zł').filter({ visible: true })).toHaveCount(4);
    await explorer.getByRole('button', { name: /^SP4/ }).click();
    await expect(page).toHaveURL(/#sp4$/);
    const house = page.getByRole('region', { name: 'Dom SP4' });
    await expect(house.getByRole('link', { name: 'Zapytaj mailem o SP4' })).toBeVisible();

    await house.getByRole('button', { name: 'Wszystkie domy' }).click();
    await expect(house).toBeHidden();
    await expect(page).toHaveURL(new RegExp(`${INVESTMENT_PATH}$`));

    await explorer.getByRole('button', { name: /^SP2/ }).click();
    await page.getByRole('link', { name: 'Wejdź do środka' }).click();
    await expect(page.getByRole('heading', { name: 'Dom SP2', exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Historia ceny' })).toBeVisible();
  });

  test('opens the house from a shared link', async ({ page }) => {
    await page.goto(`${INVESTMENT_PATH}#sp6`);
    await expect(page.getByRole('region', { name: 'Dom SP6' })).toBeVisible();
  });

  test('model loads and takes picks', async ({ page }) => {
    test.setTimeout(MODEL_LOAD_TIMEOUT_MS * 2);
    await page.goto(INVESTMENT_PATH);
    const explorer = explorerIn(page);
    await startModel(page, 'ready');

    await explorer.getByRole('button', { name: 'Dom SP1', exact: true }).click();
    await expect(page.getByRole('region', { name: 'Dom SP1' })).toBeVisible();
  });

  test('scrolling over the model scrolls the page', async ({ page }) => {
    test.setTimeout(MODEL_LOAD_TIMEOUT_MS * 2);
    await page.goto(INVESTMENT_PATH);
    await startModel(page, 'ready');
    await explorerIn(page).locator('canvas').hover();
    const scrollBefore = await page.evaluate(() => window.scrollY);
    await page.mouse.wheel(0, 400);
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(scrollBefore + 100);
  });

  test('without WebGL prices and plans stay available', async ({ page }) => {
    await page.addInitScript(() => {
      HTMLCanvasElement.prototype.getContext = () => null;
    });
    await page.goto(INVESTMENT_PATH);
    await startModel(page, 'failed');
    await explorerIn(page).getByRole('button', { name: /^SP1/ }).click();
    await page.getByRole('link', { name: 'Wejdź do środka' }).click();
    await expect(page.getByRole('group', { name: 'Parter domu SP1, rzut' })).toBeVisible();
  });
});

test.describe('House walk', () => {
  test('floor plan steers the walk', async ({ page }) => {
    await page.goto(`${INVESTMENT_PATH}sp2/`);

    const walk = page.getByRole('region', { name: 'Spacer po domu SP2' });
    const roomTitle = walk.locator('[data-room-title]');
    await expect(roomTitle).toHaveText('Salon z kuchnią');

    await walk.getByRole('button', { name: 'Piętro' }).click();
    const plan = walk.getByRole('group', { name: 'Piętro domu SP2, rzut' });
    await plan.getByRole('button', { name: /^Pokój 3/ }).click();
    await expect(roomTitle).toHaveText('Pokój 3');
  });

  test('labels on the model lead into rooms and the arrows between them', async ({ page }) => {
    test.setTimeout(MODEL_LOAD_TIMEOUT_MS * 2);
    await page.goto(`${INVESTMENT_PATH}sp1/`);
    await startModel(page, 'ready');
    await page.getByRole('button', { name: 'Piętro', exact: true }).click();
    await page.locator('.estate-room-label', { hasText: 'Pokój 1' }).click();
    await expect(page.locator('[data-room-title]')).toHaveText('Pokój 1');
    await page.getByRole('button', { name: 'Następne pomieszczenie' }).click();
    await expect(page.locator('[data-room-title]')).toHaveText('Pokój 2');
  });

  test('picking a neighbouring house on the model opens its page', async ({ page }) => {
    test.setTimeout(MODEL_LOAD_TIMEOUT_MS * 2);
    await page.goto(`${INVESTMENT_PATH}sp3/`);
    await startModel(page, 'ready');
    await page.getByRole('button', { name: 'Z góry' }).click();
    await page.getByRole('button', { name: 'Od ulicy' }).click();
    await page.getByRole('button', { name: 'Dom SP4', exact: true }).click();
    await expect(page).toHaveURL(/\/sp4\/$/);
    await expect(page.getByRole('heading', { name: 'Dom SP4', exact: true })).toBeVisible();
  });
});
