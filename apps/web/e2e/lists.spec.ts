import { expect, test, type Page } from '@playwright/test';
import { checkPage } from './check-page';
import { enterWithGoogle, openDemo } from './people';

test.use({ locale: 'es-MX' });

/** From the sidebar, or from "Más" in a phone. */
async function openSection(page: Page, name: string) {
  const more = page.getByRole('link', { name: 'Más', exact: true });
  const section = page.getByRole('link', { name, exact: true });
  await expect(more.or(section).first()).toBeVisible();
  if (await more.isVisible()) await more.click();
  await section.click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(name);
}

test('lists the briefs of every project', async ({ page }) => {
  await openDemo(page);
  await openSection(page, 'Briefs');
  const main = page.getByRole('main');
  await expect(main).toContainText('Identidad Estudio Nopal');
  await checkPage(page);
  await main.getByRole('link', { name: 'Lanzamiento, brief creativo' }).click();
  await expect(page.getByRole('region', { name: 'Texto' })).toBeVisible();
});

test('filters the creatives by format', async ({ page }) => {
  await openDemo(page);
  await openSection(page, 'Creativos');
  const main = page.getByRole('main');
  const all = await main.getByRole('listitem').count();
  await checkPage(page);
  await main.getByRole('link', { name: 'Story', exact: true }).click();
  await expect(main.getByRole('listitem')).toHaveCount(1);
  expect(all).toBeGreaterThan(1);
  await main.getByRole('link', { name: 'Luz suave 01' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Luz suave 01',
  );
});

test('searches in titles, texts and files', async ({ page }) => {
  await openDemo(page);
  await page.getByRole('link', { name: 'Buscar', exact: true }).click();
  await checkPage(page);
  const main = page.getByRole('main');
  const box = page.getByRole('searchbox', { name: 'Buscar en el espacio' });
  await box.fill('SUAVE');
  await box.press('Enter');
  await expect(main.getByRole('status')).toContainText(
    /resultados? para «SUAVE»/,
  );
  await expect(page).toHaveURL(/search\?q=SUAVE$/);
  const pieces = page.getByRole('region', { name: 'Piezas' });
  await expect(pieces.locator('mark').first()).toHaveText('suave');
  await checkPage(page);
  await box.fill('no existe esto');
  await box.press('Enter');
  await expect(main.getByRole('status')).toContainText('Sin resultados');
  await page.goBack();
  await expect(box).toHaveValue('SUAVE');
  await pieces.getByRole('link').first().click();
  await expect(page.getByRole('region', { name: 'Texto' })).toBeVisible();
});

test('says what goes where there is nothing yet', async ({ page }) => {
  await enterWithGoogle(page);
  await openSection(page, 'Creativos');
  await expect(page.getByText('Todavía no hay creativos')).toBeVisible();
  await openSection(page, 'Briefs');
  await expect(page.getByText('Todavía no hay briefs')).toBeVisible();
});
