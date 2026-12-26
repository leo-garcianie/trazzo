import { randomUUID } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';
import { checkPage } from './check-page';
import { openDemo } from './people';

test.use({ locale: 'es-MX' });

async function openChat(page: Page) {
  await openDemo(page);
  await page
    .getByRole('main')
    .getByRole('link', { name: 'Identidad Estudio Nopal', exact: true })
    .first()
    .click();
  await page.getByRole('main').getByRole('link', { name: 'Trazzo IA' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Trazzo IA');
}
const question = (page: Page) =>
  page.getByRole('textbox', { name: 'Tu pregunta' });
const answers = (page: Page) =>
  page.getByRole('article', { name: 'Respuesta de Trazzo IA' });

test('answers, and turns a plan into pieces', async ({ page }) => {
  await openChat(page);
  await checkPage(page);
  await page.getByRole('button', { name: /^Planea las piezas/ }).click();
  await expect(answers(page)).toContainText('Faltan dos piezas');
  await expect(answers(page).locator('strong')).toHaveText('dos piezas');
  await expect(page.getByText('Respuesta lista.')).toBeAttached();
  await checkPage(page);

  await answers(page)
    .getByRole('checkbox', { name: /Set para Story/ })
    .click();
  await answers(page)
    .getByRole('button', { name: 'Agregar 1 pieza al tablero' })
    .click();
  await expect(answers(page)).toContainText('Ya están en el tablero');
  await answers(page).getByRole('link', { name: 'Ver el tablero' }).click();
  await expect(
    page.getByRole('link', { name: 'Correo de intriga' }),
  ).toBeVisible();
  await expect(page.getByRole('link', { name: 'Set para Story' })).toHaveCount(
    0,
  );
});

test('keeps the conversation, and starts another', async ({ page }) => {
  await openChat(page);
  await question(page).fill('¿Qué falta?');
  await question(page).press('Enter');
  await expect(answers(page)).toContainText('para la entrega.');
  await expect(question(page)).toHaveValue('');
  await expect(page).toHaveURL(/conversation=/);
  await page.reload();
  await expect(answers(page)).toContainText('para la entrega.');

  const all = page.getByRole('navigation', { name: 'Conversaciones' });
  await all.getByRole('link', { name: 'Nueva conversación' }).click();
  await expect(answers(page)).toHaveCount(0);
  await question(page).fill('Otra cosa');
  await question(page).press('Enter');
  await expect(all.getByRole('link', { name: 'Otra cosa' })).toBeVisible();
  await expect(answers(page)).toHaveCount(1);
  await expect(page.getByText('Respuesta lista.')).toBeAttached();
  await all.getByRole('link', { name: '¿Qué falta?' }).click();
  await expect(page.getByText('¿Qué falta?').last()).toBeVisible();
  await expect(page.getByRole('listitem').getByText('Otra cosa')).toHaveCount(
    0,
  );
});

test('stops an answer, and resumes it', async ({ page }) => {
  await openChat(page);
  await question(page).fill('Escribe despacio');
  await question(page).press('Enter');
  await expect(answers(page)).toContainText('para la entrega.');
  await page.getByRole('button', { name: 'Detener' }).click();
  await expect(answers(page)).toContainText('se detuvo aquí');
  await page.getByRole('button', { name: 'Retomar la respuesta' }).click();
  await expect(answers(page)).toHaveCount(1);
  await expect(answers(page)).toContainText(
    'para la entrega.Faltan dos piezas para la entrega.',
  );
  await expect(page.getByText('Respuesta lista.')).toBeAttached();
  await expect(answers(page)).not.toContainText('se detuvo');
});

test('finishes the answer of someone who left', async ({ page }) => {
  await openChat(page);
  await question(page).fill('Escribe despacio');
  await question(page).press('Enter');
  await expect(answers(page)).toContainText('para la entrega.');
  await page.reload();
  await expect(page.getByText('Trazzo IA está escribiendo…')).toBeVisible();
  await page.getByRole('button', { name: 'Detener' }).click();
  await expect(answers(page)).toContainText('se detuvo aquí');
});

test('shows an example when it cannot answer', async ({ page }) => {
  await openChat(page);
  await page.route('**/conversations/*/messages', (route) =>
    route.fulfill({
      status: 503,
      json: {
        code: 'ai.unavailable',
        message: 'No key',
        requestId: randomUUID(),
        details: {},
      },
    }),
  );
  await question(page).fill('¿Qué falta?');
  await page.getByRole('button', { name: 'Enviar' }).click();
  await expect(page.getByRole('main').getByRole('alert')).toContainText(
    'no está disponible',
  );
  await expect(
    page.getByRole('region', { name: 'Un ejemplo de lo que responde' }),
  ).toContainText('tres piezas');
  // What they wrote is still there.
  await expect(question(page)).toHaveValue('¿Qué falta?');
  await checkPage(page);
});
