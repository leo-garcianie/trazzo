import { expect, test, type Page } from '@playwright/test';
import { checkPage } from './check-page';
import { openDemo } from './people';

test.use({ locale: 'es-MX' });

async function openPiece(page: Page, project: string, name: string) {
  await openDemo(page);
  await page.getByRole('main').getByRole('link', { name: project }).click();
  // A phone shows one column of the board at a time.
  await page.getByRole('button', { name: 'Lista', exact: true }).click();
  await page.getByRole('link', { name }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(name);
}
const text = (page: Page) => page.getByRole('region', { name: 'Texto' });

async function write(page: Page, words: string) {
  await text(page).getByRole('button', { name: 'Editar texto' }).click();
  await expect(
    page.getByRole('textbox', { name: 'Texto de la pieza' }),
  ).toBeFocused();
  await page.keyboard.press('ControlOrMeta+End');
  await page.keyboard.type(words);
  await text(page).getByRole('button', { name: 'Terminar' }).click();
  await expect(text(page)).toContainText(words.trim());
  await expect(
    text(page).getByRole('button', { name: 'Editar texto' }),
  ).toBeVisible();
}

/** Drags over some words, as with the mouse. */
const select = (page: Page, words: string) =>
  text(page).evaluate((root, words) => {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const node = walker.currentNode;
      const at = node.textContent!.indexOf(words);
      if (at < 0) continue;
      getSelection()!.setBaseAndExtent(node, at, node, at + words.length);
      return;
    }
    throw new Error(`No "${words}"`);
  }, words);

test('compares the versions of a text and restores one', async ({ page }) => {
  await openPiece(
    page,
    'Lanzamiento de primavera',
    'Lanzamiento, brief creativo',
  );
  await write(page, ' Agregado ahora');
  await text(page).getByRole('link', { name: 'Versiones' }).click();
  await expect(
    page.getByRole('heading', { name: /^Versión 2, del / }),
  ).toBeVisible();
  const main = page.getByRole('main');
  await expect(main.getByRole('insertion').first()).toHaveText(
    /Agregado ahora/,
  );
  // It is what the piece already says.
  const restore = main.getByRole('button', { name: 'Recuperar esta versión' });
  await expect(restore).toHaveCount(0);
  await checkPage(page);

  const list = page.getByRole('navigation', { name: 'Versiones' });
  await expect(list.getByRole('link')).toHaveCount(2);
  await list.getByRole('link', { name: /^Versión 1/ }).click();
  await expect(
    page.getByRole('heading', { name: /^Versión 1, del / }),
  ).toBeVisible();
  await restore.click();
  const dialog = page.getByRole('dialog', { name: '¿Recuperar la versión 1?' });
  await expect(dialog).toContainText('versión 3');
  await checkPage(page);
  await dialog.getByRole('button', { name: 'Recuperar esta versión' }).click();
  await expect(text(page)).toBeVisible();
  await expect(text(page)).not.toContainText('Agregado ahora');
  await text(page).getByRole('link', { name: 'Versiones' }).click();
  await expect(list.getByRole('link')).toHaveCount(3);
  await expect(
    list.getByRole('link', { name: /^Versión 3, actual/ }),
  ).toContainText('Recuperada de la versión 1');
});

test('comments on a fragment, which follows its text', async ({ page }) => {
  await openPiece(
    page,
    'Lanzamiento de primavera',
    'Lanzamiento, brief creativo',
  );
  await select(page, 'suscriptores');
  await checkPage(page);
  await page.getByRole('button', { name: 'Comentar este fragmento' }).click();
  const comments = page.getByRole('region', { name: 'Comentarios' });
  const box = comments.getByLabel('Nuevo comentario');
  await expect(box).toBeFocused();
  await expect(comments.getByRole('blockquote')).toHaveText('suscriptores');
  await box.fill('¿Cuántos son?');
  await comments.getByRole('button', { name: 'Comentar', exact: true }).click();
  const thread = comments
    .getByRole('article')
    .filter({ hasText: '¿Cuántos son?' });
  await expect(thread).toBeVisible();
  const mark = text(page).locator('mark');
  await expect(mark).toHaveText('suscriptores');
  await thread.getByRole('link', { name: 'suscriptores' }).click();
  await expect(mark).toBeInViewport();
  await checkPage(page);

  // Another text before it.
  await text(page).getByRole('button', { name: 'Editar texto' }).click();
  await expect(
    page.getByRole('textbox', { name: 'Texto de la pieza' }),
  ).toBeFocused();
  await page.keyboard.press('ControlOrMeta+Home');
  await page.keyboard.type('Nuestro ');
  await text(page).getByRole('button', { name: 'Terminar' }).click();
  await expect(text(page)).toContainText('Nuestro');
  await expect(mark).toHaveText('suscriptores');

  await thread.getByRole('button', { name: 'Resolver' }).click();
  await expect(mark).toHaveCount(0);
});

test('says when the fragment changed before commenting', async ({ page }) => {
  await openPiece(
    page,
    'Lanzamiento de primavera',
    'Lanzamiento, brief creativo',
  );
  await select(page, 'suscriptores');
  await page.getByRole('button', { name: 'Comentar este fragmento' }).click();
  // Someone else writes, and this page has not heard about it.
  const path = `/api/v1/pieces/${page.url().split('/').at(-1)}/document`;
  const { revision } = (await (await page.request.get(path)).json()) as {
    revision: number;
  };
  const content = { type: 'doc', content: [] };
  const data = { revision, content };
  expect((await page.request.put(path, { data })).status()).toBe(200);
  const comments = page.getByRole('region', { name: 'Comentarios' });
  await comments.getByLabel('Nuevo comentario').fill('¿Y esto?');
  await comments.getByRole('button', { name: 'Comentar', exact: true }).click();
  await expect(comments.getByRole('alert')).toContainText('El texto cambió');
  await comments
    .getByRole('button', { name: 'Comentar toda la pieza' })
    .click();
  await expect(comments.getByLabel('Nuevo comentario')).toHaveValue('¿Y esto?');
  await comments.getByRole('button', { name: 'Comentar', exact: true }).click();
  await expect(comments.getByRole('article').last()).toContainText('¿Y esto?');
});
