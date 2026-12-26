import { expect, test, type Page } from '@playwright/test';
import { checkPage } from './check-page';
import { openDemo } from './people';

test.use({ locale: 'es-MX' });

async function openPiece(page: Page, name: string) {
  await openDemo(page);
  await page
    .getByRole('main')
    .getByRole('link', { name: 'Lanzamiento de primavera' })
    .click();
  await page.getByRole('link', { name }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(name);
}
const text = (page: Page) => page.getByRole('region', { name: 'Texto' });
const editor = (page: Page) =>
  page.getByRole('textbox', { name: 'Texto de la pieza' });
const button = (page: Page, name: string) =>
  text(page).getByRole('button', { name, exact: true });

/** One of the toolbar, which gives the focus back to the text. */
async function use(page: Page, tool: string) {
  await button(page, tool).click();
  await expect(editor(page)).toBeFocused();
}

/** At the end of a text, in a new line. */
async function startWriting(page: Page) {
  await button(page, 'Editar texto').click();
  await expect(editor(page)).toBeFocused();
  await page.keyboard.press('ControlOrMeta+End');
  await page.keyboard.press('Enter');
}

test('writes a text with everything it can have', async ({ page }) => {
  await openPiece(page, 'Textos de la landing');
  await startWriting(page);
  await text(page).getByLabel('Tipo de texto').selectOption('Título');
  await expect(editor(page)).toBeFocused();
  await page.keyboard.type('Preguntas');
  await page.keyboard.press('Enter');
  await use(page, 'Lista de tareas');
  await page.keyboard.type('Revisar precios');
  await page.keyboard.press('Enter');
  await page.keyboard.type('Pedir fotos');
  await editor(page)
    .getByRole('checkbox', { name: 'Pendiente: Revisar precios' })
    .check();
  // The focus comes back a moment later.
  await expect(editor(page)).toBeFocused();
  await page.keyboard.press('ControlOrMeta+End');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');

  await use(page, 'Negrita');
  await expect(button(page, 'Negrita')).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.type('Ver ');
  await use(page, 'Negrita');
  await button(page, 'Enlace').click();
  const link = page.getByRole('dialog', { name: 'Enlace' });
  await link.getByLabel('Dirección').fill('nada');
  await link.getByRole('button', { name: 'Guardar enlace' }).click();
  await expect(link.getByRole('alert')).toBeVisible();
  await link.getByLabel('Dirección').fill('example.com/tienda');
  await link.getByRole('button', { name: 'Guardar enlace' }).click();
  await expect(link).toBeHidden();
  await expect(editor(page)).toBeFocused();

  await page.keyboard.press('Enter');
  await use(page, 'Insertar tabla');
  await page.keyboard.type('Pieza');
  await button(page, 'Opciones de la tabla').click();
  await use(page, 'Quitar columna');
  await expect(editor(page).getByRole('columnheader')).toHaveCount(2);
  await page.keyboard.type('Formato');
  await expect(text(page).getByText(/^Guardado: /)).toBeVisible();
  await checkPage(page);

  await button(page, 'Terminar').click();
  await expect(button(page, 'Editar texto')).toBeFocused();
  await page.reload();
  const read = text(page);
  await expect(read.getByRole('heading', { name: 'Preguntas' })).toBeVisible();
  await expect(read.getByRole('img', { name: 'Hecha' })).toHaveCount(1);
  await expect(read.getByRole('img', { name: 'Pendiente' })).toHaveCount(1);
  await expect(
    read.getByRole('link', { name: 'example.com/tienda' }),
  ).toHaveAttribute('href', 'https://example.com/tienda');
  await expect(
    read.getByRole('columnheader', { name: 'Formato' }),
  ).toBeVisible();
  await checkPage(page);
});

test('saves what was written when leaving the page', async ({ page }) => {
  await openPiece(page, 'Textos de la landing');
  await startWriting(page);
  await page.keyboard.type('Hasta aquí');
  // Before it had time to save.
  await page
    .getByRole('main')
    .getByRole('link', { name: 'Lanzamiento de primavera' })
    .click();
  await expect(page.getByRole('searchbox')).toBeVisible();
  await page.getByRole('link', { name: 'Textos de la landing' }).click();
  await expect(button(page, 'Editar texto')).toBeVisible();
  await expect(text(page)).toContainText('Hasta aquí');
});

test('warns when it cannot save, and saves later', async ({ page }) => {
  await openPiece(page, 'Textos de la landing');
  await startWriting(page);
  const path = '**/api/v1/pieces/*/document';
  await page.route(path, (route) => route.abort());
  await page.keyboard.type('Sin conexión');
  await expect(text(page).getByRole('alert')).toContainText('No hay conexión');
  await checkPage(page);
  // It does not close what is not saved.
  await button(page, 'Terminar').click();
  await expect(editor(page)).toContainText('Sin conexión');
  await page.unroute(path);
  await expect(text(page).getByText(/^Guardado: /)).toBeVisible();
  await expect(text(page).getByRole('alert')).toHaveCount(0);
});

test('does not write over someone else', async ({ page }) => {
  await openPiece(page, 'Textos de la landing');
  const path = `/api/v1/pieces/${page.url().split('/').at(-1)}/document`;
  await startWriting(page);
  await page.keyboard.type('Uno');
  await expect(text(page).getByText(/^Guardado: /)).toBeVisible();
  const { revision, content } = (await (
    await page.request.get(path)
  ).json()) as { revision: number; content: object };
  const data = { revision, content };
  expect((await page.request.put(path, { data })).status()).toBe(200);
  await page.keyboard.type(' y dos');
  await expect(text(page).getByRole('alert')).toContainText(
    'ya no se puede guardar',
  );
  // What they wrote is still there, to copy it.
  await expect(editor(page)).toContainText('Uno y dos');
  await button(page, 'Cerrar').click();
  await expect(button(page, 'Editar texto')).toBeVisible();
  await expect(text(page)).not.toContainText('y dos');
});

test('says who is writing', async ({ page }) => {
  await openPiece(page, 'Textos de la landing');
  const body = {
    code: 'document.locked',
    message: 'Someone else is writing',
    requestId: crypto.randomUUID(),
    details: {},
  };
  await page.route('**/document/lock', (route) =>
    route.fulfill({ status: 409, json: body }),
  );
  await button(page, 'Editar texto').click();
  await expect(text(page).getByRole('alert')).toContainText(
    'Alguien más está escribiendo',
  );
});

test('warns before an approved text loses its approval', async ({ page }) => {
  await openDemo(page);
  await page
    .getByRole('main')
    .getByRole('link', { name: 'Guía de regalos' })
    .click();
  // A phone shows one column of the board at a time.
  await page.getByRole('button', { name: 'Lista', exact: true }).click();
  await page.getByRole('link', { name: 'Calendario del mes' }).click();
  await button(page, 'Editar texto').click();
  const dialog = page.getByRole('dialog', {
    name: '¿Editar un texto aprobado?',
  });
  await checkPage(page);
  await dialog.getByRole('button', { name: 'Editar texto' }).click();
  await expect(editor(page)).toBeVisible();
  await editor(page).pressSequentially('Nuevo ');
  await expect(
    page.getByRole('button', { name: 'Pasar a En revisión' }),
  ).toBeVisible();
  await expect(editor(page)).toContainText('Nuevo');
});
