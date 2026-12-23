import { expect, test } from '@playwright/test';
import { checkPage } from './check-page';
import { newAddress } from './people';

test.describe('in Spanish', () => {
  test.use({ locale: 'es-MX' });

  test('the first page is the login', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveURL('/login');
    await expect(page).toHaveTitle('Entra a Trazzo | Trazzo');
    await expect(page.locator('html')).toHaveAttribute('lang', 'es');
    await expect(
      page.getByRole('heading', { name: 'Entra a Trazzo' }),
    ).toBeVisible();
    await checkPage(page);
  });

  test('changes the language and remembers it', async ({ page }) => {
    await page.goto('/login');
    await page.getByRole('combobox', { name: 'Idioma' }).selectOption('en');
    const title = page.getByRole('heading', { name: 'Log in to Trazzo' });
    await expect(title).toBeVisible();
    await expect(page).toHaveURL('/login');
    await page.goto('/');
    await expect(title).toBeVisible();
  });

  test('opens the demo from its own page', async ({ page }) => {
    await page.setExtraHTTPHeaders(newAddress());
    await page.goto('/demo');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      'Prueba Trazzo',
    );
    await expect(page.getByRole('button', { name: /Google/ })).toHaveCount(0);
    await checkPage(page);
    await page.getByRole('button', { name: 'Abrir la demo' }).click();
    await expect(page).toHaveURL(/\/w\/[\w-]+$/);
  });
});

test.describe('in English', () => {
  test.use({ locale: 'en-US' });

  test('follows the language of the browser', async ({ page }) => {
    await page.goto('/login');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(
      page.getByRole('button', { name: 'Continue with Google' }),
    ).toBeVisible();
    await checkPage(page);
  });

  test('says so when a page does not exist', async ({ page }) => {
    const response = await page.goto('/nothing/here');
    expect(response?.status()).toBe(404);
    await expect(
      page.getByRole('heading', { name: 'This page does not exist' }),
    ).toBeVisible();
    await checkPage(page);
    await page.getByRole('link', { name: 'Go to the home page' }).click();
    await expect(page).toHaveURL('/login');
  });
});
