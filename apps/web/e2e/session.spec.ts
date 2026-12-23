import { expect, test } from '@playwright/test';
import { checkPage } from './check-page';
import { enterWithGoogle, openAccount, openDemo } from './people';

test.use({ locale: 'es-MX' });

const COOKIE = 'trazzo-session';

test('tries the demo, and coming back finds the same one', async ({ page }) => {
  await openDemo(page);
  await checkPage(page);
  const { href } = new URL(page.url());
  await openDemo(page);
  expect(page.url()).toBe(href);
});

test('enters with Google and logs out', async ({ page }) => {
  await enterWithGoogle(page);
  const inside = page.url();

  await openAccount(page);
  await page.getByRole('button', { name: 'Cerrar sesión' }).click();
  await expect(page).toHaveURL('/login');
  await page.goto(inside);
  await expect(page).toHaveURL('/login');
});

test('a new account keeps the language they were reading', async ({ page }) => {
  await page.goto('/login');
  await page.getByRole('combobox', { name: 'Idioma' }).selectOption('en');
  await page.getByRole('button', { name: 'Continue with Google' }).click();
  await expect(page.getByRole('heading', { name: /^Hello/ })).toBeVisible();
  const me = await page.request.get('/api/v1/me');
  expect(await me.json()).toMatchObject({ profile: { locale: 'en' } });
});

test('says so when Google does not work', async ({ page }) => {
  await page.goto('/auth/callback?code=invented');
  await expect(page).toHaveURL('/login?failed');
  await expect(
    page.getByText('No pudimos darte acceso. Inténtalo otra vez.'),
  ).toBeVisible();
  await checkPage(page);
});

test('the page code cannot read the session, only use it', async ({ page }) => {
  await openDemo(page);
  expect(await page.evaluate(() => document.cookie)).not.toContain(COOKIE);
  const ask = () =>
    page.evaluate(async () => (await fetch('/api/v1/me')).status);
  expect(await ask()).toBe(200);
  await page.context().clearCookies();
  expect(await ask()).toBe(401);
});

test('renews the session when its hour is over', async ({ page }) => {
  await openDemo(page);
  const context = page.context();
  const read = async () => {
    const parts = (await context.cookies())
      .filter(({ name }) => name.startsWith(COOKIE))
      .sort((a, b) => a.name.localeCompare(b.name));
    const value = parts.map((part) => part.value).join('');
    const text = Buffer.from(value.replace('base64-', ''), 'base64url');
    const session = JSON.parse(text.toString()) as Record<string, unknown>;
    return { parts, session };
  };
  const { parts, session } = await read();
  const old = JSON.stringify({ ...session, expires_at: 1 });
  await context.clearCookies({ name: new RegExp(COOKIE) });
  await context.addCookies([
    {
      ...parts[0],
      name: COOKIE,
      value: `base64-${Buffer.from(old).toString('base64url')}`,
    },
  ]);
  await page.reload();
  await expect(page.getByRole('heading', { name: /^Hola/ })).toBeVisible();
  const renewed = await read();
  expect(renewed.session.refresh_token).not.toBe(session.refresh_token);
});

test('keeps a language chosen before the page is ready', async ({ page }) => {
  let open = () => {};
  const ready = new Promise<void>((resolve) => (open = resolve));
  await page.route(/\.js(\?|$)/, async (route) => {
    await ready;
    await route.continue();
  });
  await page.goto('/login', { waitUntil: 'commit' });
  await page.getByRole('combobox', { name: 'Idioma' }).selectOption('en');
  open();
  await expect(
    page.getByRole('button', { name: 'Continue with Google' }),
  ).toBeVisible();
});
