import { test, expect } from '@playwright/test';

const INVESTMENT_PATH = '/inwestycje/sloneczna-polana-iv/';

test.describe('Header', () => {
  test('floats over the hero until the page is scrolled', async ({ page }) => {
    await page.goto('/');
    const header = page.locator('[data-site-header]');
    await expect(header).toHaveAttribute('data-over-media');
    await page.mouse.wheel(0, 300);
    await expect(header).not.toHaveAttribute('data-over-media');
  });

  test('stays solid on pages without a hero', async ({ page }) => {
    await page.goto('/kontakt/');
    await expect(page.locator('[data-site-header]')).not.toHaveAttribute('data-over-media');
  });

  test('mobile menu keeps working after client-side navigation', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    const toggle = page.getByRole('button', { name: 'Menu' });
    const menu = page.getByRole('navigation', { name: 'Nawigacja mobilna' });

    await toggle.click();
    await menu.getByRole('link', { name: 'Kontakt' }).click();
    await expect(page).toHaveURL(/\/kontakt\/$/);
    await expect(menu).toBeHidden();

    await toggle.click();
    await expect(menu.getByRole('link', { name: 'Kontakt' })).toHaveAttribute('aria-current', 'page');
    await toggle.click();
    await expect(menu).toBeHidden();
  });
});

test.describe('Investment gallery', () => {
  for (const arrival of ['direct load', 'client-side navigation']) {
    test(`carousel and viewer work after ${arrival}`, async ({ page }) => {
      if (arrival === 'direct load') {
        await page.goto(INVESTMENT_PATH);
      } else {
        await page.goto('/inwestycje/');
        await page.locator(`main a[href="${INVESTMENT_PATH}"]`).click();
        await expect(page).toHaveURL(new RegExp(`${INVESTMENT_PATH}$`));
      }

      const carouselCounter = page.locator('[data-carousel-counter]');
      await expect(page.locator('[data-carousel-prev]')).toBeDisabled();
      await page.locator('[data-carousel-next]').click();
      await expect(carouselCounter).toHaveText(/^2 \//);
      await page.getByRole('button', { name: 'Przejdź do zdjęcia 1', exact: true }).click();
      await expect(carouselCounter).toHaveText(/^1 \//);

      const opener = page.getByRole('button', { name: 'Powiększ zdjęcie 1', exact: true });
      const viewer = page.getByRole('dialog');
      const viewerCounter = page.locator('[data-viewer-counter]');
      await opener.click();
      await expect(viewerCounter).toHaveText(/^1 \//);
      await expect(page.locator('body')).toHaveCSS('overflow', 'hidden');
      await page.keyboard.press('ArrowRight');
      await expect(viewerCounter).toHaveText(/^2 \//);
      await page.keyboard.press('ArrowLeft');
      await page.keyboard.press('ArrowLeft');
      await expect(viewerCounter).toHaveText(/^(\d+) \/ \1$/);

      await page.keyboard.press('Escape');
      await expect(viewer).toBeHidden();
      await expect(opener).toBeFocused();
      await expect(page.locator('body')).toHaveCSS('overflow', 'visible');
    });
  }
});

test('only one price history is open at a time', async ({ page }) => {
  await page.goto(INVESTMENT_PATH);
  const histories = page.locator('[data-price-history]');
  const openHistories = page.locator('[data-price-history][open]');

  await histories.nth(0).locator('summary').click();
  await expect(openHistories).toHaveCount(1);
  await histories.nth(1).locator('summary').click();
  await expect(histories.nth(1)).toHaveAttribute('open');
  await expect(openHistories).toHaveCount(1);
  await page.keyboard.press('Escape');
  await expect(openHistories).toHaveCount(0);
});
