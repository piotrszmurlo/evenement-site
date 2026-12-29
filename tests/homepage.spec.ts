import { test, expect } from '@playwright/test';

test.describe('Homepage', () => {
  test('leads with the current investment, then introduces the developer', async ({ page }) => {
    await page.goto('/');
    const banner = page.locator('main a[href="/inwestycje/sloneczna-polana-iv/"]');
    const introduction = page.getByRole('heading', { level: 1 });
    await expect(banner).toBeInViewport();
    await expect(introduction).toBeVisible();
    const [bannerBox, introductionBox] = [await banner.boundingBox(), await introduction.boundingBox()];
    expect(bannerBox!.y).toBeLessThan(introductionBox!.y);
    for (const button of await page.locator('[data-call-button]').all()) {
      await expect(button).toHaveAttribute('href', /^tel:\+48\d{9}$/);
    }
  });

  test('has correct page title', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveTitle(/Evenement/i);
  });

  test('has meta description', async ({ page }) => {
    await page.goto('/');
    const meta = page.locator('meta[name="description"]');
    const content = (await meta.getAttribute('content')) ?? '';
    expect(content.length).toBeGreaterThanOrEqual(140);
    expect(content.length).toBeLessThanOrEqual(160);
    expect(content).toMatch(/Białegostoku|Białystok/);
    expect(content).toMatch(/Krupnik/);
    expect(content).toMatch(/domy/i);
  });
});
