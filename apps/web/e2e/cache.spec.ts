import { expect, test, type Page } from '@playwright/test';
import { openDemo } from './people';

test.use({ locale: 'es-MX' });

const NAME = 'Lanzamiento de primavera';
const goHome = (page: Page) =>
  page.getByRole('link', { name: 'Inicio' }).first().click();
const openProject = (page: Page) =>
  page.getByRole('main').getByRole('link', { name: NAME }).click();
const title = (page: Page, name: string) =>
  page.getByRole('heading', { level: 1, name });

test('a page seen a moment ago does not load again', async ({ page }) => {
  await openDemo(page);
  await openProject(page);
  await expect(title(page, NAME)).toBeVisible();
  await goHome(page);
  await expect(title(page, 'Hola')).toBeVisible();
  // From here, the server never answers a page.
  await page.route('**/*_rsc=*', () => {});
  await openProject(page);
  await expect(title(page, NAME)).toBeVisible();
  await goHome(page);
  await expect(title(page, 'Hola')).toBeVisible();
});

test('after a change, no page stays old', async ({ page }) => {
  await openDemo(page);
  await openProject(page);
  await expect(title(page, NAME)).toBeVisible();
  const id = new URL(page.url()).pathname.split('/').at(-1);
  await goHome(page);
  await expect(title(page, 'Hola')).toBeVisible();
  await openProject(page);
  await page.getByRole('button', { name: 'Opciones del proyecto' }).click();
  await page.getByRole('button', { name: 'Editar proyecto' }).click();
  const dialog = page.getByRole('dialog', { name: 'Editar proyecto' });
  await dialog.getByLabel('Nombre').fill('Otoño');
  await dialog.getByRole('button', { name: 'Guardar cambios' }).click();
  await expect(title(page, 'Otoño')).toBeVisible();
  await goHome(page);
  await expect(
    page.getByRole('main').getByRole('link', { name: 'Otoño' }),
  ).toBeVisible();
  await page.locator(`main a[href$="${id}"]`).first().click();
  await expect(title(page, 'Otoño')).toBeVisible();
});
