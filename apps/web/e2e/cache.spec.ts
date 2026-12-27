import { expect, test, type Page } from '@playwright/test';
import { FakeRealtime } from './fake-realtime';
import { openDemo } from './people';

test.use({ locale: 'es-MX' });

const NAME = 'Lanzamiento de primavera';
const goHome = (page: Page) =>
  page.getByRole('link', { name: 'Inicio' }).first().click();
const openProject = (page: Page) =>
  page.getByRole('main').getByRole('link', { name: NAME }).click();
const title = (page: Page, name: string) =>
  page.getByRole('heading', { level: 1, name });

test('a page seen a moment ago does not load again', async ({ page }) => {
  await openDemo(page);
  await openProject(page);
  await expect(title(page, NAME)).toBeVisible();
  await goHome(page);
  await expect(title(page, 'Hola')).toBeVisible();
  // From here, the server never answers a page.
  await page.route('**/*_rsc=*', () => {});
  await openProject(page);
  await expect(title(page, NAME)).toBeVisible();
  await goHome(page);
  await expect(title(page, 'Hola')).toBeVisible();
});

test('listening to a project does not throw away the pages', async ({
  page,
}) => {
  const realtime = new FakeRealtime();
  await realtime.serve(page);
  await openDemo(page);
  await openProject(page);
  await expect(title(page, NAME)).toBeVisible();
  const project = page.url().split('/').at(-1)!;
  await expect.poll(() => realtime.countJoins(`project:${project}`)).toBe(1);
  await page.waitForLoadState('networkidle');
  await page.route('**/*_rsc=*', () => {});
  await goHome(page);
  await expect(title(page, 'Hola')).toBeVisible();
  await openProject(page);
  await expect(title(page, NAME)).toBeVisible();
  // It listens again, and nothing is new.
  await expect.poll(() => realtime.countJoins(`project:${project}`)).toBe(2);
  await page.waitForLoadState('networkidle');
  await goHome(page);
  await expect(title(page, 'Hola')).toBeVisible();
});

test('a piece with nothing new is not asked for twice', async ({ page }) => {
  const realtime = new FakeRealtime();
  await realtime.serve(page);
  await openDemo(page);
  for (const name of [
    'Lanzamiento, brief creativo',
    'Set principal de creativos',
  ]) {
    await goHome(page);
    await openProject(page);
    await expect(title(page, NAME)).toBeVisible();
    const project = page.url().split('/').at(-1)!;
    await expect
      .poll(() => realtime.countJoins(`project:${project}`))
      .toBeGreaterThan(0);
    await page.waitForLoadState('networkidle');
    // In a phone, the board only shows one column.
    await page.getByRole('button', { name: 'Lista', exact: true }).click();
    const before = realtime.countJoins(`project:${project}`);
    await page.getByRole('main').getByRole('link', { name }).first().click();
    await expect(title(page, name)).toBeVisible();
    const path = new URL(page.url()).pathname;
    const again: string[] = [];
    page.on('request', (request) => {
      const { pathname } = new URL(request.url());
      if (pathname === path && !request.headers()['next-router-prefetch'])
        again.push(pathname);
    });
    await expect
      .poll(() => realtime.countJoins(`project:${project}`))
      .toBeGreaterThan(before);
    await page.waitForLoadState('networkidle');
    expect(again).toEqual([]);
  }
});

test('after a change, no page stays old', async ({ page }) => {
  await openDemo(page);
  await openProject(page);
  await expect(title(page, NAME)).toBeVisible();
  const id = new URL(page.url()).pathname.split('/').at(-1);
  await goHome(page);
  await expect(title(page, 'Hola')).toBeVisible();
  await openProject(page);
  await page.getByRole('button', { name: 'Opciones del proyecto' }).click();
  await page.getByRole('button', { name: 'Editar proyecto' }).click();
  const dialog = page.getByRole('dialog', { name: 'Editar proyecto' });
  await dialog.getByLabel('Nombre').fill('Otoño');
  await dialog.getByRole('button', { name: 'Guardar cambios' }).click();
  await expect(title(page, 'Otoño')).toBeVisible();
  await goHome(page);
  await expect(
    page.getByRole('main').getByRole('link', { name: 'Otoño' }),
  ).toBeVisible();
  await page.locator(`main a[href$="${id}"]`).first().click();
  await expect(title(page, 'Otoño')).toBeVisible();
});
