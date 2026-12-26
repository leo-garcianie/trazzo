import type { Page, WebSocketRoute } from '@playwright/test';

type Message = [string | null, string | null, string, string, object];

/** Supabase Realtime: lets everyone in, and repeats what the test tells it. */
export class FakeRealtime {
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

  /** How many times someone began to listen to it. */
  countJoins(channel: string) {
    return this.joins.filter(({ topic }) => topic === `realtime:${channel}`)
      .length;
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
