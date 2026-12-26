import { expect, test, type Page } from '@playwright/test';
import { checkPage } from './check-page';
import { chooseFile, enterWithGoogle, openDemo } from './people';

test.use({ locale: 'es-MX' });

/** From the sidebar, or from "Más" in a phone. */
async function openSettings(page: Page, tab: string) {
  const more = page.getByRole('link', { name: 'Más', exact: true });
  const settings = page.getByRole('link', { name: 'Ajustes', exact: true });
  await expect(more.or(settings).first()).toBeVisible();
  if (await more.isVisible()) await more.click();
  await settings.click();
  const tabs = page.getByRole('navigation', { name: 'Ajustes' });
  await tabs.getByRole('link', { name: tab }).click();
  await expect(page).toHaveTitle(`${tab} | Trazzo`);
}

test('changes the profile, and downloads the data', async ({ page }) => {
  await enterWithGoogle(page);
  await openSettings(page, 'Perfil');
  const main = page.getByRole('main');
  await main.getByLabel('Nombre').fill('Inés R.');
  await main.getByLabel('Puesto').fill('Diseño');
  await main.getByLabel('Zona horaria').selectOption('Europe/Madrid');
  await main.getByRole('button', { name: 'Guardar cambios' }).click();
  await expect(main.getByText('Cambios guardados.')).toBeVisible();
  await checkPage(page);
  const me = await page.request.get('/api/v1/me');
  expect(await me.json()).toMatchObject({
    profile: {
      fullName: 'Inés R.',
      jobTitle: 'Diseño',
      timezone: 'Europe/Madrid',
    },
  });
  const download = page.waitForEvent('download');
  await main.getByRole('link', { name: 'Descargar mis datos' }).click();
  expect((await download).suggestedFilename()).toBe('trazzo.json');
});

test('deletes the account, after saying what goes with it', async ({
  page,
}) => {
  await enterWithGoogle(page);
  await openSettings(page, 'Perfil');
  const button = page.getByRole('button', { name: 'Eliminar mi cuenta' });
  await button.click();
  const dialog = page.getByRole('dialog', { name: '¿Eliminar tu cuenta?' });
  await dialog.getByRole('button', { name: 'Eliminar mi cuenta' }).click();
  await expect(dialog.getByRole('listitem')).toContainText('solo tú');
  await checkPage(page);
  await dialog.getByRole('button', { name: 'Cancelar' }).click();
  await expect(button).toBeFocused();

  await button.click();
  await dialog.getByRole('button', { name: 'Eliminar mi cuenta' }).click();
  await dialog
    .getByRole('button', { name: 'Eliminar cuenta y espacios' })
    .click();
  await expect(page).toHaveURL(/\/login$/);
});

test('renames a workspace, creates another and leaves none alone', async ({
  page,
}) => {
  await enterWithGoogle(page);
  await openSettings(page, 'Espacio');
  const main = page.getByRole('main');
  const name = main.getByLabel('Nombre del espacio', { exact: true });
  await name.fill('Taller');
  await main.getByRole('button', { name: 'Guardar cambios' }).click();
  await expect(main.getByText('Cambios guardados.')).toBeVisible();
  await checkPage(page);

  await main.getByRole('button', { name: 'Salir del espacio' }).click();
  const dialog = page.getByRole('dialog', { name: '¿Salir de Taller?' });
  await dialog.getByRole('button', { name: 'Salir' }).click();
  await expect(dialog.getByRole('alert')).toContainText('único propietario');
  await dialog.getByRole('button', { name: 'Cancelar' }).click();

  const first = page.url();
  await main.getByLabel('Nombre del espacio nuevo').fill('Otro');
  await main.getByRole('button', { name: 'Crear espacio' }).click();
  await expect(page).toHaveURL(/\/w\/[\w-]+$/);
  expect(first).not.toContain(page.url());
  await expect(page.getByText('Todavía no hay proyectos')).toBeVisible();
});

test('a plan for one has no room for more people', async ({ page }) => {
  await enterWithGoogle(page);
  await openSettings(page, 'Miembros');
  const main = page.getByRole('main');
  await main.getByLabel('Correo').fill('marta@example.com');
  await main.getByRole('button', { name: 'Crear enlace' }).click();
  await expect(main.getByRole('alert')).toContainText('no tiene lugar');
});

test('invites someone, who joins and gets another role', async ({
  page,
  browser,
  baseURL,
}) => {
  const context = await browser.newContext({ locale: 'es-MX', baseURL });
  const guest = await context.newPage();
  await enterWithGoogle(guest);
  const answer = await guest.request.get('/api/v1/me/export');
  const { profile } = (await answer.json()) as { profile: { email: string } };

  await openDemo(page);
  await openSettings(page, 'Miembros');
  const main = page.getByRole('main');
  await main.getByLabel('Correo').fill(profile.email);
  await main
    .getByRole('combobox', { name: 'Rol', exact: true })
    .selectOption('Lector');
  await main.getByRole('button', { name: 'Crear enlace' }).click();
  const link = main.getByRole('textbox', {
    name: `Enlace para ${profile.email}`,
  });
  const old = await link.inputValue();
  await checkPage(page);
  await main.getByRole('button', { name: /^Crear otro enlace/ }).click();
  await expect(link).not.toHaveValue(old);

  await guest.goto(old);
  await guest.getByRole('button', { name: 'Aceptar invitación' }).click();
  await expect(guest.getByRole('main').getByRole('alert')).toContainText(
    'ya no sirve',
  );
  await checkPage(guest);
  await guest.goto(await link.inputValue());
  await guest.getByRole('button', { name: 'Aceptar invitación' }).click();
  await expect(guest).toHaveURL(page.url().replace(/\/settings.*/, ''));

  // They see who is there, but cannot change anything.
  await openSettings(guest, 'Miembros');
  await expect(guest.getByRole('main')).toContainText('(tú)');
  await expect(guest.getByLabel('Correo')).toHaveCount(0);

  await page.reload();
  const row = main.getByRole('listitem').filter({ hasText: 'Lector' });
  const guestRow = row.filter({ has: page.locator('select') }).last();
  await guestRow.getByRole('combobox').selectOption('Editor');
  await expect
    .poll(async () => {
      const me = await guest.request.get('/api/v1/me');
      const { workspaces } = (await me.json()) as {
        workspaces: { role: string }[];
      };
      return workspaces.map(({ role }) => role);
    })
    .toContain('editor');
  await context.close();
});

test('an invitation waits for whoever has not entered', async ({ page }) => {
  await page.goto('/invitations/accept?token=no-existe');
  await expect(page.getByRole('button', { name: /demo/ })).toHaveCount(0);
  await checkPage(page);
  await page.getByRole('button', { name: /Google/ }).click();
  await expect(page).toHaveURL(/\/invitations\/accept\?token=no-existe$/);
  await page.getByRole('button', { name: 'Aceptar invitación' }).click();
  await expect(page.getByRole('main').getByRole('alert')).toContainText(
    'ya no sirve',
  );
  await expect(
    page.getByRole('button', { name: 'Usar otra cuenta de Google' }),
  ).toBeVisible();
});

test('changes to Team, and goes back to Free', async ({ page }) => {
  await enterWithGoogle(page);
  await openSettings(page, 'Plan y uso');
  const main = page.getByRole('main');
  await expect(main.getByText('Quedan 100 de 100')).toBeVisible();
  await checkPage(page);

  // Stripe notifies a second after the person is back.
  await main.getByRole('button', { name: 'Pasar a Equipo' }).click();
  await expect(main.getByText('Estamos activando Equipo')).toBeVisible();
  await expect(
    main.getByRole('heading', { name: 'Plan Equipo' }),
  ).toBeVisible();
  await expect(main.getByText('Quedan 2,500 de 2,500')).toBeVisible();
  await checkPage(page);

  await main.getByRole('button', { name: 'Volver a Gratis' }).click();
  const dialog = page.getByRole('dialog', { name: '¿Volver a Gratis?' });
  await dialog.getByRole('button', { name: 'Volver a Gratis' }).click();
  await expect(main.getByText(/Vuelve a Gratis el/)).toBeVisible();
  await main.getByRole('button', { name: 'Quedarse en Equipo' }).click();
  await expect(main.getByText(/El próximo cobro es el/)).toBeVisible();
});

test('the demo shows its usage, without payments', async ({ page }) => {
  await openDemo(page);
  await openSettings(page, 'Plan y uso');
  const main = page.getByRole('main');
  await expect(main.getByText('En la demo no se paga nada.')).toBeVisible();
  await expect(main.getByText('Créditos del plan')).toBeVisible();
  await expect(main.getByRole('button')).toHaveCount(0);
});

test('puts a photo, that shows everywhere, and takes it away', async ({
  page,
}) => {
  await openDemo(page);
  await openSettings(page, 'Perfil');
  const photo = page.getByRole('region', { name: 'Foto', exact: true });
  const picture = photo.locator('[style*="/people/"]');
  await expect(picture).toHaveCount(0);
  await chooseFile(
    page,
    photo.getByRole('button', { name: 'Subir foto' }),
    'public/examples/image-1.png',
  );
  await expect(picture).toBeVisible();
  await checkPage(page);
  const address = /"(\/people\/.+)"/.exec(
    (await picture.getAttribute('style'))!.replaceAll('&quot;', '"'),
  )![1];
  const answer = await page.request.get(address);
  // How a JPEG begins.
  expect((await answer.body()).subarray(0, 3).toString('hex')).toBe('ffd8ff');

  await photo.getByRole('button', { name: 'Quitar foto' }).click();
  await expect(picture).toHaveCount(0);
  await expect(photo.getByRole('button', { name: 'Subir foto' })).toBeVisible();
});

test('says when there is little room left for files', async ({ page }) => {
  await openDemo(page);
  const home = page.url();
  const notice = page.getByText(/^Quedan .+ MB para archivos/);
  await expect(page.getByRole('article').first()).toBeVisible();
  await expect(notice).toHaveCount(0);
  // A demo has 20 MB, and what is announced already counts.
  const path = `/api/v1${new URL(home).pathname.replace('/w/', '/workspaces/')}`;
  const file = { name: 'a.pdf', mimeType: 'application/pdf' };
  const data = { ...file, sizeBytes: 17 * 1024 * 1024 };
  const sent = await page.request.post(`${path}/files`, { data });
  expect(sent.status()).toBe(201);
  await page.reload();
  await expect(notice).toBeVisible();
  await checkPage(page);
  await openSettings(page, 'Plan y uso');
  await expect(page.getByText(/^Queda poco lugar/)).toBeVisible();
  await checkPage(page);
});
