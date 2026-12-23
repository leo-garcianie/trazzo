import { expect, test, type Page } from '@playwright/test';
import { checkPage } from './check-page';
import { openDemo } from './people';

test.use({ locale: 'es-MX' });

const NAME = 'Kit de prensa';
async function openPiece(page: Page) {
  await openDemo(page);
  await page
    .getByRole('main')
    .getByRole('link', { name: 'Lanzamiento de primavera' })
    .click();
  await page.getByRole('link', { name: NAME }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(NAME);
}
async function choose(page: Page, option: string) {
  await page.getByRole('button', { name: 'Opciones de la pieza' }).click();
  await page.getByRole('button', { name: option }).click();
}

test('edits a piece', async ({ page }) => {
  await openPiece(page);
  await expect(page).toHaveTitle(`${NAME} | Trazzo`);
  await checkPage(page);
  await choose(page, 'Editar pieza');
  const dialog = page.getByRole('dialog', { name: 'Editar pieza' });
  await checkPage(page);
  await dialog.getByLabel('Título').fill('Kit para medios');
  await dialog.getByLabel('Descripción').fill('Logos y fotos');
  await dialog.getByLabel('Responsable').selectOption('Julia Sáenz');
  await dialog.getByLabel('Inicio').fill('2030-02-10');
  await dialog.getByLabel('Fecha de entrega').fill('2030-02-01');
  await dialog.getByLabel('Costo').fill('800');
  await dialog.getByRole('button', { name: 'Guardar cambios' }).click();
  // It starts after it is due.
  await expect(dialog.getByRole('alert')).toBeVisible();
  await dialog.getByLabel('Inicio').fill('2030-01-10');
  await dialog.getByRole('button', { name: 'Guardar cambios' }).click();

  await expect(dialog).toBeHidden();
  const main = page.getByRole('main');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Kit para medios',
  );
  for (const text of ['Logos y fotos', 'Julia Sáenz', '1 feb 2030', '$800'])
    await expect(main).toContainText(text);
  await main.getByRole('link', { name: 'Lanzamiento de primavera' }).click();
  await expect(
    page.getByRole('article', { name: 'Kit para medios' }),
  ).toContainText('$800');
});

test('does not lose what someone else changed', async ({ page }) => {
  await openPiece(page);
  await choose(page, 'Editar pieza');
  const path = `/api/v1/pieces/${page.url().split('/').at(-1)}`;
  const { revision } = (await (await page.request.get(path)).json()) as {
    revision: number;
  };
  const data = { revision, title: 'De otra persona' };
  expect((await page.request.patch(path, { data })).status()).toBe(200);
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Descripción').fill('Mía');
  await dialog.getByRole('button', { name: 'Guardar cambios' }).click();
  await expect(dialog.getByRole('alert')).toContainText('Alguien más cambió');
});

test('changes the status of a piece from its page', async ({ page }) => {
  await openDemo(page);
  // From what waits for a review.
  await page.getByRole('link', { name: 'Set principal de creativos' }).click();
  await page.getByRole('button', { name: 'Pasar a Borrador' }).click();
  await expect(page.getByRole('status')).toHaveText(
    '«Set principal de creativos» pasó a Borrador.',
  );
  await expect(
    page.getByRole('button', { name: 'Pasar a En revisión' }),
  ).toBeVisible();
  await checkPage(page);
});

test('deletes a piece, and undoes it', async ({ page }) => {
  await openPiece(page);
  await choose(page, 'Eliminar pieza');
  await checkPage(page);
  const dialog = page.getByRole('dialog', { name: `¿Eliminar «${NAME}»?` });
  await dialog.getByRole('button', { name: 'Eliminar pieza' }).click();
  await expect(page.getByText(`Eliminaste «${NAME}».`)).toBeVisible();
  await checkPage(page);
  await page.getByRole('button', { name: 'Deshacer' }).click();
  await choose(page, 'Eliminar pieza');
  await dialog.getByRole('button', { name: 'Eliminar pieza' }).click();
  await expect(page.getByText(`Eliminaste «${NAME}».`)).toBeVisible();
  await page
    .getByRole('main')
    .getByRole('link', { name: 'Lanzamiento de primavera' })
    .click();
  await expect(page.getByRole('searchbox')).toBeVisible();
  await expect(page.getByRole('link', { name: NAME })).toHaveCount(0);
});
