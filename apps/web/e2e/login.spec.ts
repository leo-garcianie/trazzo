import { expect, test } from '@playwright/test';
import { checkPage } from './check-page';
import { DEMO_PORT } from '../playwright.config';
import { newAddress, openAccount } from './people';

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
    await expect(page).toHaveURL(/\/w\/[\w-]+$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(/^Hola/);
  });
});

test.describe('without accounts', () => {
  test.use({ locale: 'es-MX', baseURL: `http://localhost:${DEMO_PORT}` });

  test('goes straight to the demo, and there is no login', async ({ page }) => {
    await page.setExtraHTTPHeaders(newAddress());
    await page.goto('/');
    await expect(page).toHaveURL(/\/w\/[\w-]+$/);
    const home = page.url();
    await expect(page.getByText(/^Esto es una demo/)).toBeVisible();
    await checkPage(page);
    // Whoever comes back finds the same one.
    await page.goto('/login');
    await expect(page).toHaveURL(home);
    await openAccount(page);
    await expect(page.getByRole('combobox', { name: 'Idioma' })).toBeVisible();
    await expect(
      page.getByRole('button', { name: 'Cerrar sesión' }),
    ).toHaveCount(0);
  });

  test('says that the copy is being made', async ({ page }) => {
    await page.setExtraHTTPHeaders(newAddress());
    let open = () => {};
    const wait = new Promise<void>((resolve) => (open = resolve));
    await page.route('**/demo', async (route) => {
      if (route.request().method() === 'POST') await wait;
      await route.continue();
    });
    await page.goto('/');
    await expect(page.getByRole('status')).toContainText(
      'Preparando tu espacio',
    );
    await checkPage(page);
    open();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(/^Hola/);
    await expect(page.getByText('Preparando tu espacio')).toBeHidden();
  });

  test('says so when the demo does not open', async ({ page }) => {
    await page.setExtraHTTPHeaders(newAddress());
    // What the server answers when the API is not there.
    let broken = true;
    await page.route('**/demo', (route) =>
      broken && route.request().method() === 'POST'
        ? route.abort()
        : route.continue(),
    );
    await page.goto('/');
    const retry = page.getByRole('button', { name: 'Intentar de nuevo' });
    await expect(retry).toBeVisible();
    await checkPage(page);
    broken = false;
    await retry.click();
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
