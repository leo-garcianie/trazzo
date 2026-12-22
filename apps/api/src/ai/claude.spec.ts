import { Claude } from './claude.js';
import type { ChatPart } from './text-model.js';

const usage = {
  input_tokens: 1000,
  cache_creation_input_tokens: 0,
  cache_read_input_tokens: 10_000,
  output_tokens: 1,
};
const start = {
  type: 'message_start',
  message: {
    id: 'msg_1',
    type: 'message',
    role: 'assistant',
    model: 'claude-sonnet-5-6',
    content: [],
    stop_reason: null,
    stop_sequence: null,
    usage,
  },
};
const block = (index: number, content_block: object, delta: object) => [
  { type: 'content_block_start', index, content_block },
  { type: 'content_block_delta', index, delta },
  { type: 'content_block_stop', index },
];
const text = (value: string) =>
  block(0, { type: 'text', text: '' }, { type: 'text_delta', text: value });
const end = (stop_reason: string) => [
  {
    type: 'message_delta',
    delta: { stop_reason, stop_sequence: null },
    usage: { output_tokens: 200 },
  },
  { type: 'message_stop' },
];

/** Claude, with a recorded answer instead of the network. */
function claudeWith(body: string, type: string, status = 200) {
  const sent: Record<string, unknown>[] = [];
  const claude = new Claude({
    apiKey: 'test',
    maxRetries: 0,
    fetch: (_url, init) => {
      sent.push(JSON.parse(init?.body as string) as Record<string, unknown>);
      const headers = { 'Content-Type': type };
      return Promise.resolve(new Response(body, { status, headers }));
    },
  });
  return { claude, sent };
}

const streaming = (events: { type: string }[]) =>
  claudeWith(
    events
      .map(
        (event) => `event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`,
      )
      .join(''),
    'text/event-stream',
  );

async function chat(claude: Claude) {
  const parts: ChatPart[] = [];
  const request = {
    locale: 'es',
    context: '{}',
    turns: [{ role: 'user', text: 'Hola' }],
    signal: new AbortController().signal,
  } as const;
  for await (const part of claude.chat({
    ...request,
    turns: [...request.turns],
  })) {
    parts.push(part);
  }
  return parts;
}

describe('Claude', () => {
  it('passes the text along and adds up the cost', async () => {
    const { claude, sent } = streaming([
      start,
      ...text('Hola'),
      ...end('end_turn'),
    ]);
    const [first, last] = await chat(claude);
    expect(first).toEqual({ type: 'text', text: 'Hola' });
    expect(last).toMatchObject({ type: 'end', reason: 'done' });
    // 1,000 x $2 + 10,000 x $0.10 + 200 x $10, per million.
    expect(last).toHaveProperty('costUsd', expect.closeTo(0.005, 6));
    expect(sent[0]).toMatchObject({ model: 'claude-sonnet-5-6', stream: true });
  });

  it('brings the pieces it proposes, with their introduction', async () => {
    const pieces = [{ kind: 'copy', title: 'A', summary: 'B' }];
    const call = {
      type: 'tool_use',
      id: 't',
      name: 'propose_pieces',
      input: {},
    };
    const input = JSON.stringify({ message: 'Mira', pieces });
    const delta = { type: 'input_json_delta', partial_json: input };
    const { claude } = streaming([
      start,
      ...block(0, call, delta),
      ...end('tool_use'),
    ]);
    expect(await chat(claude)).toMatchObject([
      { type: 'text', text: 'Mira' },
      { type: 'end', reason: 'done', proposal: pieces },
    ]);
  });

  it('tells a refusal from an answer that ran out of room', async () => {
    for (const [stop, reason] of [
      ['refusal', 'refused'],
      ['max_tokens', 'cut'],
    ]) {
      const { claude } = streaming([start, ...text('A'), ...end(stop)]);
      expect((await chat(claude)).at(-1)).toMatchObject({ reason });
    }
  });

  it('never throws from a chat', async () => {
    const error = JSON.stringify({
      type: 'error',
      error: { type: 'x', message: '' },
    });
    const { claude } = claudeWith(error, 'application/json', 500);
    expect(await chat(claude)).toMatchObject([
      { reason: 'failed', costUsd: 0 },
    ]);
  });

  it('gives the versions of a fragment', async () => {
    const answer = (stop_reason: string) =>
      JSON.stringify({
        ...start.message,
        content: [{ type: 'text', text: '{"versions":["Uno "," ","Dos"]}' }],
        stop_reason,
      });
    const request = {
      text: 'A',
      tone: 'bold',
      locale: 'es',
      voice: '',
    } as const;
    const good = claudeWith(answer('end_turn'), 'application/json');
    const { options } = await good.claude.rewrite(request);
    expect(options).toEqual(['Uno', 'Dos']);
    expect(good.sent[0]).toMatchObject({ model: 'claude-haiku-5-5' });

    const bad = claudeWith(answer('refusal'), 'application/json');
    expect((await bad.claude.rewrite(request)).options).toBeNull();
  });
});
