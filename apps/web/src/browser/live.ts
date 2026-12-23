import type { RealtimeClient } from '@supabase/realtime-js';

export type LiveAccess = {
  url: string;
  key: string;
  token: string;
  /** In milliseconds. */
  expiresAt: number;
};

/** The library asks every 25 seconds, and the token has to outlast that. */
const MARGIN = 60_000;

/**
 * Only in memory, and only for one connection: whoever enters next in this
 * tab must not find the one of the person before.
 */
function keepAccess() {
  let access: LiveAccess | null = null;
  return async () => {
    if (access && access.expiresAt - MARGIN > Date.now()) return access;
    const response = await fetch('/live').catch(() => null);
    access = response?.ok ? ((await response.json()) as LiveAccess) : null;
    return access;
  };
}

/**
 * Listens to a channel of the database: docs/api.md. A message only says what
 * changed, so whoever listens asks the API for it. Answers how to stop.
 */
export function listen(
  channel: string,
  events: string[],
  onMessage: (event: string, payload: Record<string, unknown>) => void,
  /** Each time it connects: something may have changed before. */
  onConnect: () => void,
) {
  let stopped = false;
  let client: RealtimeClient | undefined;
  const getAccess = keepAccess();
  void (async () => {
    const [{ RealtimeClient }, access] = await Promise.all([
      import('@supabase/realtime-js'),
      getAccess(),
    ]);
    if (stopped || !access) return;
    client = new RealtimeClient(`${access.url}/realtime/v1`, {
      params: { apikey: access.key },
      accessToken: async () => (await getAccess())?.token ?? null,
    });
    // Without waiting, it would join without the token and be turned away.
    await client.setAuth();
    if (stopped) return;
    const joined = client.channel(channel, { config: { private: true } });
    for (const event of events)
      joined.on('broadcast', { event }, ({ payload }) =>
        onMessage(event, payload as Record<string, unknown>),
      );
    joined.subscribe((status) => {
      if (status === 'SUBSCRIBED') onConnect();
    });
  })().catch(console.error);
  return () => {
    stopped = true;
    void client?.removeAllChannels();
  };
}
