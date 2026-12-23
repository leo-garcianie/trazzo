import { expect, test, type Page } from '@playwright/test';
import { checkPage } from './check-page';
import { openDemo } from './people';

test.use({ locale: 'es-MX' });

async function openPiece(page: Page, name: string) {
  await openDemo(page);
  await page
    .getByRole('main')
    .getByRole('link', { name: 'Lanzamiento de primavera', exact: true })
    .first()
    .click();
  await page.getByRole('button', { name: 'Lista', exact: true }).click();
  await page.getByRole('link', { name }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(name);
}

test('rewrites a fragment only when they choose a version', async ({
  page,
}) => {
  await openPiece(page, 'Textos de la landing');
  await page.getByRole('button', { name: 'Editar texto' }).click();
  const editor = page.getByRole('textbox', { name: 'Texto de la pieza' });
  await expect(editor).toBeFocused();
  const rewrite = page.getByRole('button', { name: 'Reescribir con IA' });
  await expect(rewrite).toBeDisabled();
  await page.keyboard.press('ControlOrMeta+End');
  await page.keyboard.press('Enter');
  await page.keyboard.type('Llega la primavera');
  await page.keyboard.press('Shift+Home');
  await rewrite.click();

  const dialog = page.getByRole('dialog', { name: 'Reescribir con Trazzo IA' });
  await expect(dialog).toContainText('Llega la primavera');
  await expect(
    dialog.getByRole('button', { name: 'Reemplazar' }),
  ).toBeDisabled();
  await dialog.getByRole('button', { name: 'Audaz' }).click();
  await dialog.getByRole('radio', { name: 'Luz de primavera.' }).check();
  await checkPage(page);
  await dialog.getByRole('button', { name: 'Cancelar' }).click();
  await expect(editor).toContainText('Llega la primavera');

  await rewrite.click();
  await dialog.getByRole('button', { name: 'Más corto' }).click();
  await dialog.getByRole('radio', { name: 'Luz de primavera.' }).check();
  await dialog.getByRole('button', { name: 'Reemplazar' }).click();
  await expect(editor).toContainText('Luz de primavera.');
  await expect(editor).not.toContainText('Llega la primavera');
  await expect(editor).toBeFocused();
});

test('generates images, and adds the ones they choose', async ({ page }) => {
  await openPiece(page, 'Set principal de creativos');
  const files = page.getByRole('region', { name: 'Archivos' });
  await files.getByRole('button', { name: 'Generar con Trazzo IA' }).click();
  const dialog = page.getByRole('dialog', { name: 'Generar imágenes' });
  // It says what it costs, and does not let them ask for more than they have.
  await expect(dialog.getByRole('status')).toContainText(
    '4 × 12 créditos = 48',
  );
  await dialog.getByText('8', { exact: true }).click();
  await expect(dialog.getByRole('status')).toContainText('No alcanza');
  await expect(
    dialog.getByRole('button', { name: 'Generar 8' }),
  ).toBeDisabled();
  await dialog.getByText('2', { exact: true }).click();
  await dialog.getByLabel('Instrucciones').fill('Taza sobre piedra clara');
  await checkPage(page);
  await dialog.getByRole('button', { name: 'Generar 2' }).click();

  // They go on without the window, and without the page.
  await dialog.getByRole('button', { name: /^Cerrar y seguir/ }).click();
  await page.reload();
  await files.getByRole('button', { name: 'Ver imágenes generadas' }).click();
  await dialog.getByRole('checkbox', { name: 'Variación 2' }).check();
  await checkPage(page);
  await dialog.getByRole('button', { name: 'Agregar 1 imagen' }).click();
  await expect(dialog).toBeHidden();
  await expect(
    files.getByRole('heading', { name: 'Variación 2' }),
  ).toBeVisible();
  await expect(
    files.getByRole('button', { name: 'Generar con Trazzo IA' }),
  ).toBeVisible();
});
