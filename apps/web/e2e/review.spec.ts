import { expect, test, type Page } from '@playwright/test';
import { checkPage } from './check-page';
import { openDemo } from './people';

test.use({ locale: 'es-MX' });

async function openPiece(page: Page, name: string) {
  await openDemo(page);
  // From what waits for a review.
  await page.getByRole('link', { name }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(name);
}
const decisions = (page: Page) =>
  page.getByRole('region', { name: 'Decisiones', exact: true });
const comments = (page: Page) =>
  page.getByRole('region', { name: 'Comentarios' });

test('asks for changes, saying which ones', async ({ page }) => {
  await openPiece(page, 'Lanzamiento, brief creativo');
  await expect(page.getByRole('region', { name: 'Texto' })).toContainText(
    'Lanzar la colección de primavera',
  );
  await checkPage(page);
  await page.getByRole('button', { name: 'Pedir cambios' }).click();
  const dialog = page.getByRole('dialog', { name: 'Pedir cambios' });
  await checkPage(page);
  const what = dialog.getByRole('textbox', { name: '¿Qué hay que cambiar?' });
  // Without a comment it does not go.
  await dialog.getByRole('button', { name: 'Pedir cambios' }).click();
  await expect(what).toBeFocused();
  await what.fill('Falta el presupuesto de pauta.');
  await dialog.getByRole('button', { name: 'Pedir cambios' }).click();

  await expect(dialog).toBeHidden();
  await expect(page.getByText(/^Pediste cambios/)).toBeVisible();
  await expect(decisions(page)).toContainText('pidió cambios');
  await expect(comments(page)).toContainText('Falta el presupuesto de pauta.');
  // It is a draft again, and there is nothing to decide.
  await expect(
    page.getByRole('button', { name: 'Pasar a En revisión' }),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: 'Aprobar' })).toHaveCount(0);
  await checkPage(page);
});

test('approves in the name of the team when the client decides', async ({
  page,
}) => {
  await openPiece(page, 'Lanzamiento, brief creativo');
  await expect(
    page.getByText(/la aprobación final es del cliente/),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Aprobar' }).click();
  await expect(page.getByText(/Falta la del cliente/)).toBeVisible();
  await expect(decisions(page)).toContainText('aprobó');
  // Still in review.
  await expect(
    page.getByRole('button', { name: 'Pasar a Borrador' }),
  ).toBeVisible();
});

test('decides about each file on its own', async ({ page }) => {
  await openPiece(page, 'Set principal de creativos');
  const files = page.getByRole('region', { name: 'Archivos' });
  await expect(files.getByRole('listitem')).toHaveCount(2);
  await expect(files.getByText('Aprobada', { exact: true })).toHaveCount(1);
  await checkPage(page);
  await files.getByRole('button', { name: /^Pedir cambios en/ }).click();
  const dialog = page.getByRole('dialog', { name: /^Pedir cambios en/ });
  await dialog.getByRole('textbox').fill('El botón, más arriba.');
  await dialog.getByRole('button', { name: 'Pedir cambios' }).click();
  await expect(files.getByText('Con cambios pedidos')).toBeVisible();
  await expect(decisions(page)).toContainText('pidió cambios en «');
  await expect(
    page.getByRole('button', { name: 'Pasar a En revisión' }),
  ).toBeVisible();
});

test('does not approve a text that changed meanwhile', async ({ page }) => {
  await openPiece(page, 'Lanzamiento, brief creativo');
  const path = `/api/v1/pieces/${page.url().split('/').at(-1)}/document`;
  const { revision, content } = (await (
    await page.request.get(path)
  ).json()) as { revision: number; content: { content: object[] } };
  content.content.push({
    type: 'paragraph',
    content: [{ type: 'text', text: 'Y una sesión de fotos.' }],
  });
  const data = { revision, content };
  expect((await page.request.put(path, { data })).status()).toBe(200);
  await page.getByRole('button', { name: 'Aprobar' }).click();
  await expect(page.getByText(/Hay una versión más nueva/)).toBeVisible();
  // And there it is.
  await expect(page.getByText('Y una sesión de fotos.')).toBeVisible();
});

test('talks about a piece', async ({ page }) => {
  await openPiece(page, 'Lanzamiento, brief creativo');
  const all = comments(page);
  const thread = (text: string) =>
    all.getByRole('article').filter({ hasText: text });

  const box = all.getByRole('textbox', { name: 'Nuevo comentario' });
  await box.fill('¿Ya lo vio Laura?');
  await all.getByRole('checkbox', { name: /cliente/ }).check();
  await all.getByRole('button', { name: 'Comentar', exact: true }).click();
  const mine = thread('¿Ya lo vio Laura?');
  await expect(mine).toContainText('Lo ve el cliente');
  await expect(box).toHaveValue('');
  await expect(all.getByRole('checkbox')).not.toBeChecked();

  await mine.getByRole('button', { name: 'Responder' }).click();
  await mine.getByRole('textbox', { name: /^Tu respuesta/ }).fill('Todavía no');
  await checkPage(page);
  await mine.getByRole('button', { name: 'Responder' }).last().click();
  await expect(mine).toContainText('Todavía no');
  await expect(mine.getByRole('textbox')).toHaveCount(0);

  const options = mine.getByRole('button', {
    name: 'Opciones de tu comentario',
  });
  await options.last().click();
  await mine.getByRole('button', { name: 'Editar' }).last().click();
  await mine.getByRole('textbox', { name: 'Tu comentario' }).fill('Hoy lo ve');
  await mine.getByRole('button', { name: 'Guardar' }).click();
  await expect(mine).toContainText('editado');
  await expect(mine).toContainText('Hoy lo ve');

  await options.last().click();
  await mine.getByRole('button', { name: 'Eliminar' }).last().click();
  await page
    .getByRole('dialog', { name: '¿Eliminar tu comentario?' })
    .getByRole('button', { name: 'Eliminar' })
    .click();
  await expect(mine).toContainText('Comentario eliminado');
  await checkPage(page);

  await mine.getByRole('button', { name: 'Resolver' }).click();
  await expect(mine).toBeHidden();
  await all.getByText('Resueltos (1)').click();
  await expect(mine).toBeVisible();
  await mine.getByRole('button', { name: 'Reabrir' }).click();
  await expect(all.getByText('Resueltos (1)')).toHaveCount(0);
  await expect(mine).toBeVisible();
});

test('only its author can change a comment', async ({ page }) => {
  await openPiece(page, 'Set principal de creativos');
  // Laura is the client.
  const said = comments(page).getByText('Me encanta la primera');
  await expect(said).toBeVisible();
  await expect(
    comments(page).getByText('Cliente', { exact: true }),
  ).toBeVisible();
  await expect(
    comments(page).getByRole('button', { name: 'Opciones de tu comentario' }),
  ).toHaveCount(0);
});

test('mentions someone in a comment and in its answer', async ({ page }) => {
  await openPiece(page, 'Lanzamiento, brief creativo');
  const area = comments(page);
  await area.getByRole('textbox', { name: 'Nuevo comentario' }).fill('Mira');
  await area.getByRole('button', { name: 'Mencionar a alguien' }).click();
  await checkPage(page);
  const sent = page.waitForRequest(
    (request) =>
      request.method() === 'POST' && request.url().endsWith('/threads'),
  );
  await page.getByRole('button', { name: 'Julia Sáenz', exact: true }).click();
  await page.keyboard.type('esto');
  await area.getByRole('button', { name: 'Comentar', exact: true }).click();
  const { mentions } = (await sent).postDataJSON() as { mentions: string[] };
  expect(mentions).toHaveLength(1);
  const comment = area
    .getByRole('article')
    .filter({ hasText: 'Mira @Julia Sáenz esto' });
  await expect(comment.locator('strong', { hasText: '@Julia' })).toBeVisible();
});
