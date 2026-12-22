import { expect, test } from '@playwright/test';
import { checkPage } from './check-page';
import { enterWithGoogle } from './people';

test.use({ locale: 'es-MX' });

test('creates a project, and it shows everywhere', async ({ page }) => {
  await enterWithGoogle(page);
  const main = page.getByRole('main');
  await main.getByRole('link', { name: 'Nuevo proyecto' }).click();
  await expect(page).toHaveTitle('Nuevo proyecto | Trazzo');
  await expect(main.getByRole('radio', { name: 'Sello' })).toBeChecked();
  await checkPage(page);

  await page.getByRole('textbox', { name: 'Nombre' }).fill('Café Monte');
  await main.getByRole('radio', { name: 'Lanzamiento' }).check();
  await main.getByRole('button', { name: 'Ver las 24' }).click();
  await main.getByRole('radio', { name: 'Taza' }).check();
  await checkPage(page);
  await main.getByRole('button', { name: 'Crear proyecto' }).click();

  await expect(
    page.getByRole('heading', { level: 1, name: 'Café Monte' }),
  ).toBeVisible();
  await expect(main).toContainText('3 piezas');
  // Without loading the page again.
  await page.getByRole('link', { name: 'Inicio' }).first().click();
  await expect(
    page.getByRole('article').filter({ hasText: 'Café Monte' }),
  ).toBeVisible();
  const links = page.getByRole('link', { name: /Café Monte/ });
  const phone = page.viewportSize()!.width < 960;
  await expect(links).toHaveCount(phone ? 1 : 2);
});

test('says so when the plan has no room for more', async ({ page }) => {
  await enterWithGoogle(page);
  const path = `/api/v1${new URL(page.url()).pathname.replace('/w/', '/workspaces/')}/projects`;
  for (const name of ['Uno', 'Dos', 'Tres']) {
    expect((await page.request.post(path, { data: { name } })).status()).toBe(
      201,
    );
  }
  await page.goto(`${page.url()}/projects/new`);
  await page.getByRole('textbox', { name: 'Nombre' }).fill('Cuatro');
  await page.getByRole('button', { name: 'Crear proyecto' }).click();
  await expect(page.getByText(/^Tu plan no tiene lugar/)).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Nombre' })).toHaveValue(
    'Cuatro',
  );
  await checkPage(page);
});
