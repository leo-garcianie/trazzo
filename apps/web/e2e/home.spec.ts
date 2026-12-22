import { expect, test } from '@playwright/test';
import { checkPage } from './check-page';
import { enterWithGoogle, openAccount, openDemo } from './people';

test.use({ locale: 'es-MX' });

test('the home shows the projects, and opens one', async ({ page }) => {
  await openDemo(page);
  await expect(page.getByText(/^Esto es una demo/)).toBeVisible();
  const projects = page.getByRole('region', { name: 'Proyectos' });
  const cards = projects.getByRole('article');
  expect(await cards.count()).toBeGreaterThan(1);
  await expect(
    page.getByRole('region', { name: 'Esperan tu revisión' }),
  ).toContainText('En revisión');
  await checkPage(page);

  const link = cards.first().getByRole('link');
  const name = await link.innerText();
  await link.click();
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
  await expect(page).toHaveTitle(`${name} | Trazzo`);
  await checkPage(page);
});

test('a new workspace has an empty home', async ({ page }) => {
  await enterWithGoogle(page);
  await expect(
    page.getByRole('heading', { level: 1, name: 'Hola, Inés' }),
  ).toBeVisible();
  await expect(page.getByText('Todavía no hay proyectos')).toBeVisible();
  await expect(page.getByText(/^Esto es una demo/)).toBeHidden();
  await checkPage(page);
});

test('changes the language of the account', async ({ page }) => {
  await enterWithGoogle(page);
  await openAccount(page);
  await checkPage(page);
  await page.getByRole('combobox', { name: 'Idioma' }).selectOption('en');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  const me = await page.request.get('/api/v1/me');
  expect(await me.json()).toMatchObject({ profile: { locale: 'en' } });
});

test('another workspace looks like it does not exist', async ({ page }) => {
  await openDemo(page);
  await page.goto('/w/00000000-0000-4000-8000-000000000000');
  await expect(
    page.getByRole('heading', { name: 'Esta página no existe' }),
  ).toBeVisible();
});
