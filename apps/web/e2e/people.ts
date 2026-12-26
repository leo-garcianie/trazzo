import { randomInt } from 'node:crypto';
import { expect, type Locator, type Page } from '@playwright/test';

/** Each one comes from their own address: the API has limits for each. */
export const newAddress = () => ({
  'x-forwarded-for': `10.${randomInt(256)}.${randomInt(256)}.${randomInt(256)}`,
});

export async function openDemo(page: Page) {
  await page.setExtraHTTPHeaders(newAddress());
  await page.goto('/login');
  await page.getByRole('button', { name: /demo/ }).click();
  await expect(page).toHaveURL(/\/w\/[\w-]+$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/^Hola/);
}

export async function enterWithGoogle(page: Page) {
  await page.goto('/login');
  await page.getByRole('button', { name: /Google/ }).click();
  await expect(page).toHaveURL(/\/w\/[\w-]+$/);
}

/** The menu of the sidebar, or "Más" in a phone. */
export async function openAccount(page: Page) {
  const more = page.getByRole('link', { name: 'Más' });
  const menu = page.getByRole('button', { name: /^Cuenta/ });
  await expect(more.or(menu)).toBeVisible();
  if (await more.isVisible()) {
    await more.click();
    await expect(page).toHaveURL(/\/more$/);
  } else await menu.click();
}

/** Chooses a file with a button that opens the window of the computer. */
export async function chooseFile(page: Page, button: Locator, path: string) {
  const chooser = page.waitForEvent('filechooser');
  await button.click();
  await (await chooser).setFiles(path);
}
