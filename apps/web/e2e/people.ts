import { randomInt } from 'node:crypto';
import { expect, type Page } from '@playwright/test';

export async function openDemo(page: Page) {
  // Each one comes from its own address: there is a limit of demos for each.
  const address = `10.${randomInt(256)}.${randomInt(256)}.${randomInt(256)}`;
  await page.setExtraHTTPHeaders({ 'x-forwarded-for': address });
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
