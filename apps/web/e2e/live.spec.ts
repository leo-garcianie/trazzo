import { expect, test, type Page, type WebSocketRoute } from '@playwright/test';
import { openDemo } from './people';

test.use({ locale: 'es-MX' });

type Message = [string | null, string | null, string, string, object];

/** Supabase Realtime: lets everyone in, and repeats what the test tells it. */
class FakeRealtime {
  readonly joins: { topic: string; payload: object }[] = [];
  private readonly sockets = new Set<WebSocketRoute>();

  async serve(page: Page) {
    await page.routeWebSocket(/\/realtime\/v1\/websocket/, (socket) => {
      this.sockets.add(socket);
      socket.onMessage((text) => {
        const [join, ref, topic, event, payload] = JSON.parse(
          String(text),
        ) as Message;
        if (event === 'phx_join') this.joins.push({ topic, payload });
        const answer = { status: 'ok', response: { postgres_changes: [] } };
        socket.send(JSON.stringify([join, ref, topic, 'phx_reply', answer]));
      });
    });
  }

  announce(channel: string, event: string, payload: object) {
    const body = { type: 'broadcast', event, payload };
    const topic = `realtime:${channel}`;
    for (const socket of this.sockets)
      socket.send(JSON.stringify([null, null, topic, 'broadcast', body]));
  }

  async cut() {
    const sockets = [...this.sockets];
    this.sockets.clear();
    await Promise.all(sockets.map((socket) => socket.close({ code: 1012 })));
  }
}

const NAME = 'Textos de la landing';
const inReview = (page: Page) =>
  page
    .locator('[aria-labelledby="column-in_review"]')
    .getByText(NAME, { exact: true });

test('shows at once what someone else changes', async ({ page }) => {
  const realtime = new FakeRealtime();
  await realtime.serve(page);
  await openDemo(page);
  await page
    .getByRole('main')
    .getByRole('link', { name: 'Lanzamiento de primavera' })
    .click();
  await expect(page.getByRole('searchbox')).toBeVisible();
  const project = page.url().split('/').at(-1)!;

  // It asks for the channel of this project, as someone and not in public.
  await expect.poll(() => realtime.joins.length).toBe(1);
  expect(realtime.joins[0]).toMatchObject({
    topic: `realtime:project:${project}`,
    payload: {
      config: { private: true },
      access_token: expect.stringMatching(/^ey/),
    },
  });

  // Connecting also asks for everything again. After that, only a message does.
  await page.waitForLoadState('networkidle');

  type Piece = { id: string; title: string; revision: number };
  const pieces = `/api/v1/projects/${project}/pieces`;
  const find = async () =>
    ((await (await page.request.get(pieces)).json()) as Piece[]).find(
      ({ title }) => title === NAME,
    )!;
  const move = async (status: string) => {
    const { id, revision } = await find();
    const data = { revision, status, afterId: null };
    const answer = await page.request.post(`/api/v1/pieces/${id}/move`, {
      data,
    });
    expect(answer.status()).toBe(200);
    return { id, revision: revision + 1 };
  };

  // Outside this screen, as if it were another person.
  const changed = await move('in_review');
  await expect(inReview(page)).toHaveCount(0);
  realtime.announce(`project:${project}`, 'piece.changed', changed);
  await expect(inReview(page)).toHaveCount(1, { timeout: 3000 });

  // Without connection nobody tells it, and it catches up when it is back.
  await realtime.cut();
  await move('draft');
  await expect.poll(() => realtime.joins.length).toBe(2);
  await expect(inReview(page)).toHaveCount(0);
});

test('shows at once what someone says about a piece', async ({ page }) => {
  const realtime = new FakeRealtime();
  await realtime.serve(page);
  await openDemo(page);
  await page.getByRole('link', { name: 'Lanzamiento, brief creativo' }).click();
  await expect(page.getByRole('region', { name: 'Texto' })).toBeVisible();
  const [project, , pieceId] = page.url().split('/').slice(-3);
  await expect.poll(() => realtime.joins.length).toBe(1);
  await page.waitForLoadState('networkidle');

  const data = { body: '¿Lo vemos hoy?' };
  const path = `/api/v1/pieces/${pieceId}/threads`;
  expect((await page.request.post(path, { data })).status()).toBe(201);
  await expect(page.getByText(data.body)).toHaveCount(0);
  realtime.announce(`project:${project}`, 'thread.changed', { pieceId });
  await expect(page.getByText(data.body)).toBeVisible();
});

test('gives nothing to whoever has not entered', async ({ request }) => {
  expect((await request.get('/live')).status()).toBe(401);
});
