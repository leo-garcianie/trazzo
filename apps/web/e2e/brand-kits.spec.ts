import { expect, test } from '@playwright/test';
import { checkPage } from './check-page';
import { openDemo } from './people';

test.use({ locale: 'es-MX' });

const PIXEL =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';

test('makes a brand kit, and a project uses it', async ({ page }) => {
  await openDemo(page);
  const home = page.url();
  await page.goto(`${home}/settings/brand-kits`);
  const main = page.getByRole('main');
  await expect(main.getByRole('heading', { level: 2 })).toHaveCount(1);
  await checkPage(page);

  await main.getByRole('button', { name: 'Nuevo kit' }).click();
  const dialog = page.getByRole('dialog', { name: 'Nuevo kit' });
  await dialog.getByLabel('Nombre', { exact: true }).fill('Nopal');
  await dialog.locator('input[type=file]').setInputFiles({
    name: 'nopal.png',
    mimeType: 'image/png',
    buffer: Buffer.from(PIXEL, 'base64'),
  });
  await dialog.getByRole('button', { name: 'Agregar color' }).click();
  await dialog.getByLabel('Color 1', { exact: true }).fill('#336699');
  await dialog.getByLabel('Nombre del color 1').fill('Azul');
  await dialog.getByLabel('Tono de voz').fill('Sobrio.');
  await checkPage(page);
  await dialog.getByRole('button', { name: 'Guardar kit' }).click();
  await expect(dialog).toBeHidden();
  const kit = main.getByRole('listitem', { name: 'Nopal' });
  await expect(kit).toContainText('#336699');
  await expect(kit).toContainText('Sobrio.');

  // Two of the same workspace cannot have the same name.
  await main.getByRole('button', { name: 'Nuevo kit' }).click();
  await dialog.getByLabel('Nombre', { exact: true }).fill('Nopal');
  await dialog.getByRole('button', { name: 'Guardar kit' }).click();
  await expect(dialog.getByRole('alert')).toContainText('Ya hay un kit');
  await dialog.getByRole('button', { name: 'Cancelar' }).click();

  await kit.getByRole('button', { name: 'Opciones de Nopal' }).click();
  await page.getByRole('button', { name: 'Editar', exact: true }).click();
  const edit = page.getByRole('dialog', { name: 'Editar Nopal' });
  await edit.getByRole('button', { name: 'Quitar el color 1' }).click();
  await edit.getByRole('button', { name: 'Guardar kit' }).click();
  await expect(edit).toBeHidden();
  await expect(kit).not.toContainText('Azul');

  await page.goto(home);
  await main.getByRole('link', { name: 'Identidad Estudio Nopal' }).click();
  await page.getByRole('button', { name: 'Opciones del proyecto' }).click();
  await page.getByRole('button', { name: /^Editar/ }).click();
  const project = page.getByRole('dialog');
  await project
    .getByRole('combobox', { name: 'Kit de marca' })
    .selectOption('Nopal');
  await project.getByRole('button', { name: 'Guardar' }).click();
  await expect(project).toBeHidden();
  const id = page.url().split('/').at(-1)!;
  const answer = await page.request.get(`/api/v1/projects/${id}`);
  expect(await answer.json()).toHaveProperty('brandKitId', expect.any(String));
});
