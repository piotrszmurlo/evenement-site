import { test, expect } from '@playwright/test';

test.describe('Unit inquiry', () => {
  test('carries the chosen house to the contact page', async ({ page }) => {
    await page.goto('/inwestycje/sloneczna-polana-iv/#sp1');
    await page.getByRole('link', { name: 'Zapytaj o SP1' }).click();

    await expect(page.getByText('Pytasz o dom SP1')).toBeVisible();
    await expect(page.locator('[data-unit-inquiry-email]')).toHaveAttribute(
      'href',
      /^mailto:.+\?subject=Zapytanie%20o%20dom%20SP1$/,
    );
  });

  test('carries the house from the phone contact bar and still offers a call', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/inwestycje/sloneczna-polana-iv/sp1/');
    const bar = page.getByRole('complementary', { name: 'Szybki kontakt' });
    await expect(bar.getByRole('link', { name: /^Zadzwoń/ })).toHaveAttribute('href', /^tel:\+48\d{9}$/);

    await bar.getByRole('link', { name: 'Napisz' }).click();
    await expect(page.getByText('Pytasz o dom SP1')).toBeVisible();
    await expect(page.getByLabel('Imię i nazwisko')).toBeInViewport();
  });

  test('ignores an unknown house in the URL', async ({ page }) => {
    await page.goto('/kontakt/?dom=XX9');
    await expect(page.locator('[data-unit-inquiry]')).toBeHidden();
  });
});

test('full-size gallery image loads only after opening the viewer', async ({ page }) => {
  await page.goto('/inwestycje/sloneczna-polana-iv/');
  const viewerImage = page.locator('[data-gallery-viewer-image]');
  await expect(viewerImage).not.toHaveAttribute('src');
  const opener = page.getByRole('button', { name: 'Powiększ zdjęcie 1', exact: true });
  const fullSizeSrc = await opener.getAttribute('data-full-size-src');
  await opener.click();
  await expect(viewerImage).toBeVisible();
  await expect(viewerImage).toHaveAttribute('src', fullSizeSrc!);
});
