import { test, expect, type Page } from '@playwright/test';

async function fillInquiry(page: Page, contact = 'jan@example.com') {
  await page.getByLabel('Imię i nazwisko').fill('Jan Kowalski');
  await page.getByLabel('Telefon lub e-mail').fill(contact);
  await page.getByLabel('Wiadomość').fill('Czy dom jest wolny?');
  await page.getByRole('button', { name: 'Wyślij wiadomość' }).click();
}

test('sends the inquiry with the chosen house', async ({ page }) => {
  let submitted = '';
  await page.route('**/api/kontakt', (route) => {
    submitted = route.request().postData() ?? '';
    return route.fulfill({ contentType: 'text/plain; charset=utf-8', body: 'Dziękujemy za wiadomość.' });
  });
  await page.goto('/kontakt/?dom=SP1');
  await fillInquiry(page);

  await expect(page.getByText('Dziękujemy za wiadomość.')).toBeVisible();
  await expect(page.locator('[data-inquiry-form]')).toBeHidden();
  expect(submitted).toMatch(/name="unit"\s+SP1/);
});

test('keeps the message and offers the phone number when sending fails', async ({ page }) => {
  await page.route('**/api/kontakt', (route) => route.abort());
  await page.goto('/kontakt/');
  await fillInquiry(page);

  await expect(page.getByRole('alert')).toContainText('Nie udało się wysłać wiadomości.');
  await expect(page.getByRole('alert').getByRole('link')).toHaveAttribute('href', /^tel:/);
  await expect(page.getByLabel('Wiadomość')).toHaveValue('Czy dom jest wolny?');
});

test('does not submit an unreachable contact', async ({ page }) => {
  let requests = 0;
  await page.route('**/api/kontakt', (route) => {
    requests += 1;
    return route.abort();
  });
  await page.goto('/kontakt/');
  await fillInquiry(page, 'jan');
  await expect(page.locator('[data-inquiry-contact]:invalid')).toBeVisible();
  expect(requests).toBe(0);
});

test('brings the confirmation into view on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route('**/api/kontakt', (route) =>
    route.fulfill({ contentType: 'text/plain; charset=utf-8', body: 'Dziękujemy za wiadomość. Odezwiemy się wkrótce.' }),
  );
  await page.goto('/kontakt/');
  await fillInquiry(page);

  const headerBottom = await page.locator('header').first().evaluate((header) => header.getBoundingClientRect().bottom);
  await expect
    .poll(async () => (await page.getByText('Dziękujemy za wiadomość.').boundingBox())?.y)
    .toBeGreaterThan(headerBottom);
  await expect(page.getByText('Dziękujemy za wiadomość.')).toBeInViewport();
});
