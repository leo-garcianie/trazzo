import { expect, test, type Page } from '@playwright/test';
import { checkPage } from './check-page';
import { openDemo } from './people';

test.use({ locale: 'es-MX' });

async function openProject(page: Page, name: string) {
  await openDemo(page);
  await page.getByRole('main').getByRole('link', { name }).click();
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
}
const card = (page: Page, name: string) => page.getByRole('article', { name });
const column = (page: Page, name: string) =>
  page.getByRole('region', { name, exact: true });
/** In a phone, only one column is seen. */
async function showColumn(page: Page, name: string) {
  await expect(page.getByRole('searchbox')).toBeVisible();
  const tab = page.getByRole('button', { name: new RegExp(`^${name}`) });
  if (await tab.isVisible()) await tab.click();
}
async function choose(page: Page, piece: string, option: string) {
  await page.getByRole('button', { name: `Opciones de ${piece}` }).click();
  await page.getByRole('button', { name: option }).click();
}

test('moves a piece from its menu, and it stays there', async ({ page }) => {
  await openProject(page, 'Lanzamiento de primavera');
  await expect(page.getByRole('region', { name: 'Resumen' })).toContainText(
    '$24,000',
  );
  await checkPage(page);
  const name = 'Textos de la landing';
  await page.getByRole('button', { name: `Opciones de ${name}` }).click();
  await checkPage(page);
  await page.getByRole('button', { name: 'Pasar a En revisión' }).click();
  await expect(page.getByRole('status')).toHaveText(
    `«${name}» pasó a En revisión.`,
  );
  await page.reload();
  await showColumn(page, 'En revisión');
  await expect(column(page, 'En revisión')).toContainText(name);

  // This project waits for its client.
  await choose(page, name, 'Pasar a Aprobado');
  await expect(page.getByText(/solo el cliente puede aprobar/)).toBeVisible();
  await expect(column(page, 'En revisión')).toContainText(name);
  await checkPage(page);
});

test('drags a piece to another column', async ({ page, isMobile }) => {
  test.skip(isMobile, 'a phone uses the menu');
  await openProject(page, 'Lanzamiento de primavera');
  const piece = card(page, 'Textos de la landing');
  // The top of the column, over the first card.
  const saved = page.waitForResponse(/\/move$/);
  await piece.dragTo(column(page, 'En revisión'), {
    targetPosition: { x: 60, y: 30 },
  });
  const first = column(page, 'En revisión').getByRole('article').first();
  await expect(first).toContainText('Textos de la landing');
  expect((await saved).status()).toBe(200);
  await page.reload();
  await expect(first).toContainText('Textos de la landing');
});

test('adds a piece and finds it', async ({ page }) => {
  await openProject(page, 'Guía de regalos');
  await page.getByRole('button', { name: 'Añadir pieza' }).click();
  const dialog = page.getByRole('dialog', { name: 'Añadir pieza' });
  await dialog.getByRole('textbox', { name: 'Título' }).fill('Menú de Navidad');
  await dialog.getByRole('combobox', { name: 'Tipo' }).selectOption('Copy');
  await dialog.getByLabel('Fecha de entrega').fill('2030-01-20');
  await dialog.getByLabel('Costo').fill('1500.5');
  await checkPage(page);
  await dialog.getByRole('button', { name: 'Añadir' }).click();
  await expect(dialog).toBeHidden();
  const added = card(page, 'Menú de Navidad');
  await expect(added).toContainText('Para el 20 ene 2030');
  await expect(added).toContainText('$1,500.5');

  await choose(page, 'Menú de Navidad', 'Pasar a En revisión');
  await expect(page.getByText(/todavía está vacía/)).toBeVisible();

  await page.getByRole('searchbox', { name: 'Buscar piezas' }).fill('navidad');
  await expect(page.getByRole('article')).toHaveCount(1);
  await page.reload();
  await expect(added).toBeVisible();
  await expect(page.getByRole('article')).toHaveCount(1);
  await page
    .getByRole('combobox', { name: 'Tipo' })
    .selectOption({ label: 'Archivos' });
  await expect(page.getByRole('article')).toHaveCount(0);
});
