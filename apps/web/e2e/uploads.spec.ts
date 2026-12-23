import { expect, test, type Page } from '@playwright/test';
import { checkPage } from './check-page';
import { openDemo } from './people';

test.use({ locale: 'es-MX' });

/** One green dot. */
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkiHL7DwAC4AGHHnnnnwAAAABJRU5ErkJggg==',
  'base64',
);
const image = (name: string) => ({ name, mimeType: 'image/png', buffer: PNG });

async function openPiece(page: Page, project: string, name: string) {
  await openDemo(page);
  await page.getByRole('main').getByRole('link', { name: project }).click();
  // A phone shows one column of the board at a time.
  await page.getByRole('button', { name: 'Lista', exact: true }).click();
  await page.getByRole('link', { name }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(name);
}
const files = (page: Page) => page.getByRole('region', { name: 'Archivos' });
const file = (page: Page, name: string) =>
  files(page)
    .getByRole('listitem')
    .filter({ has: page.getByRole('heading', { name, exact: true }) });

async function choose(
  page: Page,
  open: () => Promise<void>,
  chosen: ReturnType<typeof image>[],
) {
  const chooser = page.waitForEvent('filechooser');
  await open();
  await (await chooser).setFiles(chosen);
}
const upload = (page: Page, ...chosen: ReturnType<typeof image>[]) =>
  choose(
    page,
    () => files(page).getByRole('button', { name: 'Subir archivos' }).click(),
    chosen,
  );

test('uploads several files, and one that fails does not stop the rest', async ({
  page,
}) => {
  await openPiece(
    page,
    'Lanzamiento de primavera',
    'Set principal de creativos',
  );
  let failed = false;
  await page.route('**/storage/**', (route) => {
    if (failed || route.request().method() !== 'PUT') return route.continue();
    failed = true;
    return route.abort();
  });
  await upload(page, image('Uno.png'), image('Dos.png'), {
    ...image('Virus.exe'),
    mimeType: 'application/x-msdownload',
  });
  await expect(file(page, 'Dos')).toBeVisible();
  const waiting = page.getByRole('list', { name: 'Archivos en camino' });
  await expect(waiting.getByRole('listitem')).toHaveCount(2);
  await expect(waiting).toContainText('No se pudo subir');
  await expect(waiting).toContainText('no acepta este tipo');
  await checkPage(page);

  await waiting.getByRole('button', { name: 'Reintentar Uno.png' }).click();
  await expect(file(page, 'Uno')).toContainText('Feed');
  await waiting.getByRole('button', { name: 'Quitar Virus.exe' }).click();
  await expect(waiting).toHaveCount(0);
});

test('uploads a new version, and keeps the one before', async ({ page }) => {
  await openPiece(
    page,
    'Lanzamiento de primavera',
    'Set principal de creativos',
  );
  await upload(page, image('Portada.png'));
  const cover = file(page, 'Portada');
  await cover.getByRole('button', { name: /^Pedir cambios en/ }).click();
  const changes = page.getByRole('dialog', { name: /^Pedir cambios en/ });
  await changes.getByRole('textbox').fill('Más luz.');
  await changes.getByRole('button', { name: 'Pedir cambios' }).click();
  await expect(cover).toContainText('Con cambios pedidos');
  await cover.getByRole('button', { name: 'Opciones de Portada' }).click();
  await choose(
    page,
    () => page.getByRole('button', { name: 'Subir versión nueva' }).click(),
    [image('Otra.png')],
  );
  await expect(cover).toContainText('Versión 2');
  // It has to be decided again.
  await expect(cover).toContainText('Por revisar');
  await cover.getByText('Versiones anteriores (1)').click();
  await expect(
    cover.getByRole('link', { name: 'Abrir la versión 1 de Portada' }),
  ).toHaveAttribute('href', /^\/files\//);
  await checkPage(page);

  await cover.getByRole('button', { name: 'Opciones de Portada' }).click();
  await page.getByRole('button', { name: 'Eliminar', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: '¿Eliminar «Portada»?' });
  await dialog.getByRole('button', { name: 'Eliminar' }).click();
  await expect(cover).toHaveCount(0);
});

test('warns before an approved piece loses its approval', async ({ page }) => {
  await openPiece(page, 'Lanzamiento de primavera', 'Fotos de producto');
  await upload(page, image('Extra.png'));
  const dialog = page.getByRole('dialog', {
    name: '¿Subir archivos a una pieza aprobada?',
  });
  await dialog.getByRole('button', { name: 'Subir archivos' }).click();
  await expect(file(page, 'Extra')).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Pasar a En revisión' }),
  ).toBeVisible();
});
