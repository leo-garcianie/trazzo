import { expect, test, type Browser, type Page } from '@playwright/test';
import { checkPage } from './check-page';
import { newAddress, openDemo } from './people';

test.use({ locale: 'es-MX' });

/** The team opens the project and makes its link. */
async function share(page: Page) {
  await openDemo(page);
  await page
    .getByRole('main')
    .getByRole('link', { name: 'Lanzamiento de primavera', exact: true })
    .first()
    .click();
  await page.getByRole('button', { name: 'Compartir' }).click();
  const dialog = page.getByRole('dialog', { name: 'Compartir con el cliente' });
  const field = dialog.getByRole('textbox', { name: 'Enlace del cliente' });
  const create = dialog.getByRole('button', { name: 'Crear enlace' });
  await expect(field.or(create)).toBeVisible();
  if (await create.isVisible()) await create.click();
  await expect(field).toHaveValue(/\/r\/[\w-]{64}$/);
  return { dialog, link: await field.inputValue() };
}

/** Another person, without an account. */
async function openAsClient(browser: Browser, link: string) {
  const context = await browser.newContext({
    locale: 'es-MX',
    extraHTTPHeaders: newAddress(),
  });
  const page = await context.newPage();
  await page.goto(link);
  return page;
}

async function sayWho(page: Page) {
  const who = page.getByRole('dialog', { name: '¿Quién eres?' });
  await expect(who).toBeVisible();
  await checkPage(page);
  await who.getByLabel('Nombre').fill('Laura Méndez');
  await who.getByLabel('Correo').fill('laura@example.com');
  await who.getByRole('button', { name: 'Continuar' }).click();
  await expect(who).toBeHidden();
}

test('a client comments and approves, giving their name once', async ({
  page,
  browser,
}) => {
  const { link } = await share(page);
  const client = await openAsClient(browser, link);
  await expect(client.getByRole('heading', { level: 1 })).toHaveText(
    'Lanzamiento de primavera',
  );
  await expect(client.locator('meta[name=robots]').first()).toHaveAttribute(
    'content',
    /noindex/,
  );
  await checkPage(client);

  await client
    .getByRole('link', { name: 'Lanzamiento, brief creativo' })
    .click();
  await expect(client).toHaveTitle(/^Lanzamiento, brief creativo/);
  const comments = client.getByRole('region', { name: 'Comentarios' });
  await expect(comments).toBeVisible();
  // What only the team sees is not even offered.
  await expect(comments.getByRole('checkbox')).toHaveCount(0);
  await checkPage(client);
  await comments
    .getByRole('textbox', { name: 'Nuevo comentario' })
    .fill('Me gusta el tono.');
  await comments.getByRole('button', { name: 'Comentar', exact: true }).click();
  await sayWho(client);
  await expect(comments.getByRole('article').last()).toContainText(
    'Laura Méndez',
  );
  await expect(comments).toContainText('Me gusta el tono.');

  await client.getByRole('button', { name: 'Aprobar' }).click();
  await expect(client.getByText('La aprobaste.')).toBeVisible();
  await expect(client.getByRole('button', { name: 'Aprobar' })).toHaveCount(0);
  await expect(
    client.getByRole('region', { name: 'Decisiones' }),
  ).toContainText('Laura Méndez aprobó');
  await client.context().close();
});

test('a client points at an image and asks for changes', async ({
  page,
  browser,
}) => {
  const { link } = await share(page);
  const client = await openAsClient(browser, link);
  await client
    .getByRole('link', { name: 'Set principal de creativos' })
    .click();
  const files = client.getByRole('region', { name: 'Archivos' });
  await files.getByRole('link').last().click();
  await client
    .getByRole('button', { name: 'Señalar un punto de la imagen' })
    .click();
  await client
    .getByRole('textbox', { name: 'Nuevo comentario' })
    .fill('Esta sombra, más suave.');
  await client.getByRole('button', { name: 'Comentar', exact: true }).click();
  // They can leave without saying it, and nothing is lost.
  const who = client.getByRole('dialog', { name: '¿Quién eres?' });
  await who.getByRole('button', { name: 'Cancelar' }).click();
  await expect(client.getByText(/^Para comentar, dinos/)).toBeVisible();
  await client.getByRole('button', { name: 'Comentar', exact: true }).click();
  await sayWho(client);
  await expect(
    client.getByRole('link', { name: 'Comentario 1' }),
  ).toBeVisible();
  await checkPage(client);

  await client.goBack();
  await files.getByRole('button', { name: /^Pedir cambios en/ }).click();
  const dialog = client.getByRole('dialog', { name: /^Pedir cambios en/ });
  await dialog.getByRole('textbox').fill('El botón, más arriba.');
  await dialog.getByRole('button', { name: 'Pedir cambios' }).click();
  await expect(client.getByText(/^Pediste cambios\. El equipo/)).toBeVisible();
  await expect(
    client.getByRole('link', { name: 'Set principal de creativos' }),
  ).toHaveCount(0);
  await client.context().close();
});

test('the team chooses the language, the last day and when it ends', async ({
  page,
  browser,
}) => {
  const { dialog, link } = await share(page);
  await checkPage(page);
  await dialog
    .getByRole('combobox', { name: 'Idioma en que abre' })
    .selectOption('en');
  const day = dialog.getByLabel('Último día (opcional)');
  await expect(async () => {
    const id = page.url().split('/').at(-1);
    const path = `/api/v1/projects/${id}/share-link`;
    const saved = (await (await page.request.get(path)).json()) as object;
    expect(saved).toHaveProperty('locale', 'en');
  }).toPass();
  await day.fill('2999-12-31');
  await day.blur();
  const approval = dialog.getByRole('checkbox', { name: /^Requiere/ });
  const required = await approval.isChecked();
  await approval.click();
  await expect(approval).toBeChecked({ checked: !required });

  const client = await openAsClient(browser, link);
  await expect(client.locator('html')).toHaveAttribute('lang', 'en');
  await expect(
    client.getByRole('heading', { name: /^Waiting for your review/ }),
  ).toBeVisible();
  // And they can change it.
  await client.getByRole('combobox').selectOption('es');
  await expect(client.locator('html')).toHaveAttribute('lang', 'es');

  await dialog.getByRole('button', { name: 'Anular enlace' }).click();
  await dialog.getByRole('button', { name: 'Sí, anular' }).click();
  await expect(
    dialog.getByRole('button', { name: 'Crear enlace' }),
  ).toBeVisible();
  await client.reload();
  await expect(client.getByRole('heading', { level: 1 })).toHaveText(
    'Este enlace no funciona',
  );
  await checkPage(client);
  await client.context().close();
});
