import { expect, test, type Page } from '@playwright/test';
import { checkPage } from './check-page';
import { chooseFile, enterWithGoogle, openDemo } from './people';

test.use({ locale: 'es-MX' });

test('creates a project, and it shows everywhere', async ({ page }) => {
  await enterWithGoogle(page);
  const main = page.getByRole('main');
  await main.getByRole('button', { name: 'Nuevo proyecto' }).click();
  await expect(
    page.getByRole('dialog', { name: 'Nuevo proyecto' }),
  ).toBeVisible();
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
  await page
    .getByRole('main')
    .getByRole('button', { name: 'Nuevo proyecto' })
    .click();
  await page.getByRole('textbox', { name: 'Nombre' }).fill('Cuatro');
  await page.getByRole('button', { name: 'Crear proyecto' }).click();
  await expect(page.getByText(/^Tu plan no tiene lugar/)).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Nombre' })).toHaveValue(
    'Cuatro',
  );
  await checkPage(page);
});

const NAME = 'Lanzamiento de primavera';
const choose = async (page: Page, option: string) => {
  await page.getByRole('button', { name: 'Opciones del proyecto' }).click();
  await page.getByRole('button', { name: option }).click();
};
const openProject = (page: Page) =>
  page.getByRole('main').getByRole('link', { name: NAME }).click();

test('edits a project', async ({ page }) => {
  await openDemo(page);
  await openProject(page);
  await choose(page, 'Editar proyecto');
  const dialog = page.getByRole('dialog', { name: 'Editar proyecto' });
  await expect(dialog.getByRole('radio', { name: 'Taza' })).toBeChecked();
  await expect(dialog.getByLabel('Presupuesto')).toHaveValue('24000');
  await checkPage(page);
  await dialog.getByLabel('Nombre').fill('Otoño');
  await dialog.getByLabel('Fecha de entrega').fill('2030-09-01');
  await dialog.getByLabel('Presupuesto').fill('30000.50');
  await dialog.getByLabel('Responsable').selectOption('Julia Sáenz');
  await dialog.getByRole('radio', { name: 'Regalo' }).check();
  await dialog.getByRole('button', { name: 'Guardar cambios' }).click();

  await expect(dialog).toBeHidden();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Otoño');
  const summary = page.getByRole('region', { name: 'Resumen' });
  await expect(summary).toContainText('1 sept 2030');
  await expect(summary).toContainText('$30,000.50');
  await expect(summary).toContainText('Dirige Julia Sáenz');
  await expect(
    page.getByRole('button', { name: 'Opciones del proyecto' }),
  ).toBeFocused();
});

test('archives a project, and recovers it', async ({ page }) => {
  await openDemo(page);
  await openProject(page);
  await choose(page, 'Archivar proyecto');
  await expect(page.getByText(/^Este proyecto está archivado/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Añadir pieza' })).toHaveCount(
    0,
  );
  await checkPage(page);
  await page.getByRole('button', { name: 'Recuperar proyecto' }).click();
  await expect(
    page.getByRole('button', { name: 'Añadir pieza' }),
  ).toBeVisible();
});

test('deletes a project after asking, and recovers it', async ({ page }) => {
  await openDemo(page);
  await openProject(page);
  const dialog = page.getByRole('dialog', { name: `¿Eliminar «${NAME}»?` });
  await choose(page, 'Eliminar proyecto');
  await checkPage(page);
  await dialog.getByRole('button', { name: 'Cancelar' }).click();
  await expect(dialog).toBeHidden();
  await choose(page, 'Eliminar proyecto');
  await dialog.getByRole('button', { name: 'Eliminar proyecto' }).click();

  await expect(page).toHaveURL(/\/projects$/);
  const row = page.getByRole('main').getByRole('link', { name: NAME });
  await expect(row).toContainText('Se borra para siempre el');
  await checkPage(page);
  await page.getByRole('link', { name: 'Inicio' }).first().click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/^Hola/);
  await expect(page.getByRole('article').filter({ hasText: NAME })).toHaveCount(
    0,
  );
  await page.getByRole('link', { name: 'Archivados y eliminados' }).click();
  await row.click();
  await expect(page.getByText(/^Este proyecto está eliminado/)).toBeVisible();
  await checkPage(page);
  await page.getByRole('button', { name: 'Recuperar proyecto' }).click();
  await expect(
    page.getByRole('button', { name: 'Añadir pieza' }),
  ).toBeVisible();
});

test('going back with a window open does not block the page', async ({
  page,
}) => {
  await openDemo(page);
  await openProject(page);
  await choose(page, 'Editar proyecto');
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.goBack();
  await openProject(page);
  await expect(page.getByRole('dialog')).toBeHidden();
  await page.getByRole('button', { name: 'Añadir pieza' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
});

test('uses an own photo as the cover', async ({ page }) => {
  await enterWithGoogle(page);
  const main = page.getByRole('main');
  await main.getByRole('button', { name: 'Nuevo proyecto' }).click();
  await page.getByRole('textbox', { name: 'Nombre' }).fill('Con foto');
  await chooseFile(
    page,
    main.getByRole('button', { name: 'Subir una foto' }),
    'public/examples/image-1.png',
  );
  await expect(main.getByRole('img', { name: 'Tu foto' })).toBeVisible();
  await checkPage(page);
  await main.getByRole('button', { name: 'Crear proyecto' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Con foto');
  await expect(
    main.locator('[style*="/storage/"]').filter({ visible: true }),
  ).toBeVisible();

  // Back to an illustration.
  await choose(page, 'Editar proyecto');
  const dialog = page.getByRole('dialog', { name: 'Editar proyecto' });
  await expect(dialog.getByRole('img', { name: 'Tu foto' })).toBeVisible();
  await dialog.getByRole('radio', { name: 'Regalo' }).check();
  await expect(dialog.getByRole('img', { name: 'Tu foto' })).toHaveCount(0);
  await dialog.getByRole('button', { name: 'Guardar cambios' }).click();
  await expect(dialog).toBeHidden();
  await expect(
    main.locator('[style*="/storage/"]').filter({ visible: true }),
  ).toHaveCount(0);
});

test('finds a deleted piece again, and recovers it', async ({ page }) => {
  await openDemo(page);
  await openProject(page);
  await page.getByRole('button', { name: 'Lista', exact: true }).click();
  const piece = page.getByRole('link', { name: 'Textos de la landing' });
  await piece.click();
  await page.getByRole('button', { name: 'Opciones de la pieza' }).click();
  await page.getByRole('button', { name: 'Eliminar pieza' }).click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Eliminar pieza' })
    .click();
  await expect(page.getByRole('button', { name: 'Deshacer' })).toBeVisible();
  await page.getByRole('main').getByRole('link', { name: NAME }).click();
  await choose(page, 'Piezas eliminadas');
  await expect(page).toHaveTitle('Piezas eliminadas | Trazzo');
  await expect(page.getByText(/^Se borra para siempre el/)).toBeVisible();
  await checkPage(page);
  await page
    .getByRole('button', { name: 'Recuperar «Textos de la landing»' })
    .click();
  await expect(page.getByText('No hay piezas eliminadas')).toBeVisible();
  await page.getByRole('main').getByRole('link', { name: NAME }).click();
  await page.getByRole('button', { name: 'Lista', exact: true }).click();
  await expect(piece).toBeVisible();
});
