import { expect, test, type Page } from '@playwright/test';
import { checkPage } from './check-page';
import { openDemo } from './people';

test.use({ locale: 'es-MX' });

async function openImage(page: Page) {
  await openDemo(page);
  await page
    .getByRole('main')
    .getByRole('link', { name: 'Lanzamiento de primavera' })
    .click();
  await page.getByRole('button', { name: 'Lista', exact: true }).click();
  await page.getByRole('link', { name: 'Set principal de creativos' }).click();
  await page.getByRole('link', { name: 'Ver Luz suave 01' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Luz suave 01',
  );
}
const surface = (page: Page) =>
  page.getByRole('button', { name: 'Señalar un punto de la imagen' });
const comments = (page: Page) =>
  page.getByRole('region', { name: 'Comentarios' });

async function comment(page: Page, text: string) {
  const box = comments(page).getByLabel('Nuevo comentario');
  await expect(box).toBeFocused();
  await box.fill(text);
  await comments(page)
    .getByRole('button', { name: 'Comentar', exact: true })
    .click();
  await expect(
    comments(page).getByRole('article').filter({ hasText: text }),
  ).toBeVisible();
}

/** Where a pin is, as a part of the image. */
async function placeOf(page: Page, number: number) {
  const image = (await page
    .getByRole('img', { name: 'Luz suave 01' })
    .boundingBox())!;
  const pin = (await page
    .getByRole('link', { name: `Comentario ${number}`, exact: true })
    .boundingBox())!;
  return [
    (pin.x + pin.width / 2 - image.x) / image.width,
    (pin.y + pin.height / 2 - image.y) / image.height,
  ];
}

test('comments on a point, in the same place on any screen', async ({
  page,
}) => {
  await openImage(page);
  const { width, height } = (await surface(page).boundingBox())!;
  const position = { x: width * 0.25, y: height * 0.4 };
  await surface(page).click({ position });
  await comment(page, 'Más luz aquí');
  await checkPage(page);
  for (const size of [360, 1300]) {
    await page.setViewportSize({ width: size, height: 900 });
    const [x, y] = await placeOf(page, 1);
    expect(x).toBeCloseTo(0.25, 1);
    expect(y).toBeCloseTo(0.4, 1);
  }

  // From the piece they also get there.
  await page.getByRole('link', { name: 'Set principal de creativos' }).click();
  await page.getByRole('link', { name: 'Sobre «Luz suave 01»' }).click();
  const thread = comments(page)
    .getByRole('article')
    .filter({ hasText: 'Más luz aquí' });
  await expect(thread).toBeInViewport();
  await thread.getByRole('button', { name: 'Resolver' }).click();
  await expect(
    page.getByRole('link', { name: 'Comentario 1', exact: true }),
  ).toHaveCount(0);
});

test('chooses a point with the keyboard', async ({ page }) => {
  await openImage(page);
  await surface(page).focus();
  for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowUp');
  await expect(surface(page)).toBeFocused();
  await page.keyboard.press('Enter');
  await comment(page, 'Desde el teclado');
  const [x, y] = await placeOf(page, 1);
  expect(x).toBeCloseTo(0.6, 1);
  expect(y).toBeCloseTo(0.48, 1);
});
