import { expect, test, type Page } from '@playwright/test';
import { checkPage } from './check-page';
import { FakeRealtime } from './fake-realtime';
import { enterWithGoogle, openDemo } from './people';

test.use({ locale: 'es-MX' });

const unread = async (page: Page) => {
  const answer = await page.request.get('/api/v1/me/notifications');
  return (await answer.json()) as {
    unread: number;
    items: { id: string; kind: string }[];
  };
};

test('tells what happened, by person and project', async ({ page }) => {
  await openDemo(page);
  await page.goto(`${page.url()}/activity`);
  const main = page.getByRole('main');
  await expect(
    page.getByRole('heading', { level: 1, name: 'Actividad' }),
  ).toBeVisible();
  await expect(main.getByRole('listitem').first()).toBeVisible();
  await checkPage(page);

  await main.getByRole('combobox', { name: 'Quién' }).selectOption('client');
  await main
    .getByRole('combobox', { name: 'Proyecto' })
    .selectOption({ label: 'Lanzamiento de primavera' });
  await main.getByRole('button', { name: 'Filtrar' }).click();
  await expect(page).toHaveURL(/who=client&project=/);
  const entries = main.getByRole('listitem');
  await expect(entries.filter({ hasNotText: 'Cliente' })).toHaveCount(0);
  await expect(entries.first()).toContainText('Lanzamiento de primavera');
  await expect(main.getByRole('combobox', { name: 'Quién' })).toHaveValue(
    'client',
  );
  await entries.first().getByRole('link').click();
  await expect(page).toHaveURL(/\/projects\/[^/]+\/pieces\//);
});

test('reads the notifications', async ({ page }) => {
  await openDemo(page);
  const before = await unread(page);
  expect(before.unread).toBeGreaterThan(1);
  await page.getByRole('link', { name: /^Notificaciones/ }).click();
  const main = page.getByRole('main');
  await expect(main.getByText(`${before.unread} sin leer`)).toBeVisible();
  await checkPage(page);

  await main.getByRole('listitem').first().getByRole('link').click();
  await expect(page).toHaveURL(/\/projects\//);
  await expect
    .poll(async () => (await unread(page)).unread)
    .toBe(before.unread - 1);

  await page.getByRole('link', { name: /^Notificaciones/ }).click();
  await main.getByRole('button', { name: 'Marcar todo como leído' }).click();
  await expect(main.getByText('Estás al día')).toBeVisible();
  await expect(main.getByRole('img', { name: 'Sin leer' })).toHaveCount(0);
  await expect(
    page.getByRole('link', { name: 'Notificaciones', exact: true }),
  ).toBeVisible();
});

test('shows at once that something arrived', async ({ page }) => {
  const realtime = new FakeRealtime();
  await realtime.serve(page);
  await openDemo(page);
  const me = await page.request.get('/api/v1/me');
  const { profile } = (await me.json()) as { profile: { id: string } };
  const channel = `profile:${profile.id}`;
  await expect.poll(() => realtime.countJoins(channel)).toBe(1);
  await page.waitForLoadState('networkidle');

  // Outside this screen, as if it were in another one.
  const link = page.getByRole('link', { name: /^Notificaciones/ });
  await expect(link).toContainText('sin leer');
  await page.request.post('/api/v1/me/notifications/read', { data: {} });
  await expect(link).toContainText('sin leer');
  realtime.announce(channel, 'notification.created', {});
  await expect(link).not.toContainText('sin leer');
});

test('says what goes where there is nothing yet', async ({ page }) => {
  await enterWithGoogle(page);
  await expect(
    page.getByRole('heading', { level: 1, name: 'Hola, Inés' }),
  ).toBeVisible();
  await page.getByRole('link', { name: /^Notificaciones/ }).click();
  await expect(page.getByText('Te avisaremos cuando')).toBeVisible();
});
