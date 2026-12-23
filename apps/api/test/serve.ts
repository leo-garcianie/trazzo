import { API_PORT, AUTH_PORT, AUTH_URL } from './serve-env.js';
import { randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import { buffer, json } from 'node:stream/consumers';
import { setTimeout as setTimeoutAsync } from 'node:timers/promises';
import { SIGNING_KEYS } from './../src/access/session.js';
import { ImageRunner } from './../src/ai/image-runner.js';
import { DatabaseService } from './../src/database/database.service.js';
import { createTestApp, signSession } from './app.js';
import { migrate } from './database.js';

/**
 * The real app for the tests of the web, with an in-memory database and its
 * own Supabase Auth: nothing leaves this computer and nothing is kept.
 */
const HOUR = 3600;

type Person = {
  id: string;
  email: string;
  is_anonymous: boolean;
  user_metadata: Record<string, unknown>;
  created_at: string;
};

const { app, privateKey, storage, payments, textModel, imageModel } =
  await createTestApp([], migrate());
await app.listen(API_PORT);
storage.uploadUrl = (path) => Promise.resolve(`${AUTH_URL}/storage/${path}`);
storage.viewUrl = storage.uploadUrl;
const types = new Map<string, string>();

/** Trazzo IA, that writes word by word and does what the question says. */
textModel.chat = async function* ({ turns, signal }) {
  const question = turns.at(-1)!.text;
  const words = 'Faltan **dos piezas** para la entrega.'.split(/(?<= )/);
  for (const text of words) {
    yield { type: 'text', text };
    await setTimeoutAsync(40);
  }
  if (question.includes('despacio')) {
    await new Promise((resolve) => signal.addEventListener('abort', resolve));
    return yield { type: 'end', reason: 'cut', costUsd: 0.01 };
  }
  const proposal = question.includes('Planea')
    ? [
        { kind: 'copy', title: 'Correo de intriga', summary: 'Una fecha.' },
        { kind: 'creative', title: 'Set para Story', summary: '' },
      ]
    : undefined;
  yield { type: 'end', reason: 'done', costUsd: 0.01, proposal };
};

textModel.options = [
  'Primavera con calma.',
  'Luz de primavera.',
  'Ya es primavera.',
];

/** One green dot, whatever they ask for. */
const DOT =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkiHL7DwAC4AGHHnnnnwAAAABJRU5ErkJggg==';
imageModel.generate = () =>
  Promise.resolve({
    data: new Uint8Array(Buffer.from(DOT, 'base64')),
    mimeType: 'image/webp',
    costUsd: 0.04,
  });
// What the worker does.
new ImageRunner(
  app.get(DatabaseService),
  storage,
  imageModel,
).onApplicationBootstrap();

/** Stripe, where every card works. It notifies after the person is back. */
payments.checkout = ({ workspaceId, seats, successUrl }) => {
  const day = (days: number) =>
    new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);
  payments.plans.set(workspaceId, {
    id: workspaceId,
    customerId: workspaceId,
    workspaceId,
    status: 'active',
    paid: true,
    ending: false,
    seats,
    startsOn: day(0),
    endsOn: day(30),
  });
  const page = new URL('/stripe', AUTH_URL);
  page.searchParams.set('workspace', workspaceId);
  page.searchParams.set('back', successUrl);
  return Promise.resolve(page.href);
};
const notifyPayment = (subscriptionId: string) =>
  fetch(`http://localhost:${API_PORT}/api/v1/webhooks/stripe`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'stripe-signature': 'valid',
    },
    body: JSON.stringify({
      id: randomUUID(),
      type: 'customer.subscription.updated',
      subscriptionId,
    }),
  });

const { jwks } = app.get<{ jwks: () => object }>(SIGNING_KEYS);
/** Whose is each token, and each code of Google. */
const people = new Map<string, Person>();

const newPerson = (anonymous: boolean, metadata = {}): Person => ({
  id: randomUUID(),
  email: anonymous ? '' : `${randomUUID()}@example.com`,
  is_anonymous: anonymous,
  user_metadata: metadata,
  created_at: new Date().toISOString(),
});

async function newSession(person: Person) {
  const refreshToken = randomUUID();
  const accessToken = await signSession(privateKey, person.id, {
    email: person.email,
    anonymous: person.is_anonymous,
    metadata: person.user_metadata,
    issuer: `${AUTH_URL}/auth/v1`,
  });
  people.set(refreshToken, person).set(accessToken, person);
  return {
    access_token: accessToken,
    token_type: 'bearer',
    expires_in: HOUR,
    expires_at: Math.floor(Date.now() / 1000) + HOUR,
    refresh_token: refreshToken,
    user: { ...person, aud: 'authenticated', app_metadata: {} },
  };
}

type Answer = { status: number; body?: object; location?: string };

async function answer(
  url: URL,
  body: Record<string, unknown>,
  token: string,
): Promise<Answer> {
  const path = url.pathname.replace('/auth/v1', '');
  if (path === '/.well-known/jwks.json') return { status: 200, body: jwks() };
  if (path === '/logout') return { status: 204 };
  if (path === '/user') {
    const person = people.get(token);
    return person ? { status: 200, body: person } : { status: 403, body: {} };
  }
  if (path === '/signup') {
    const person = newPerson(true, body.data as object);
    return { status: 200, body: await newSession(person) };
  }
  if (path === '/stripe') {
    const id = url.searchParams.get('workspace')!;
    setTimeout(() => void notifyPayment(id), 1000);
    return { status: 302, location: url.searchParams.get('back')! };
  }
  // Google, where everyone accepts at once.
  if (path === '/authorize') {
    const back = new URL(url.searchParams.get('redirect_to')!);
    const code = randomUUID();
    people.set(code, newPerson(false, { full_name: 'Inés Robles' }));
    back.searchParams.set('code', code);
    return { status: 302, location: back.href };
  }
  if (path === '/token') {
    const key = String(body.auth_code ?? body.refresh_token);
    const person = people.get(key);
    // A page asks for several things at once, and all may renew the session:
    // Supabase accepts the same refresh token again for a few seconds.
    if (body.auth_code) people.delete(key);
    if (person) return { status: 200, body: await newSession(person) };
    return { status: 400, body: { error_code: 'bad_code', msg: 'Bad code' } };
  }
  return { status: 404 };
}

createServer((request, response) => {
  void (async () => {
    if (request.url!.startsWith('/storage/')) {
      const path = request.url!.slice('/storage/'.length);
      // The browser sends the files here from the web.
      response.setHeader('access-control-allow-origin', '*');
      response.setHeader('access-control-allow-headers', '*');
      response.setHeader('access-control-allow-methods', 'PUT');
      if (request.method === 'PUT') {
        types.set(path, request.headers['content-type'] ?? '');
        await storage.put(path, await buffer(request));
      }
      const file = storage.files.get(path);
      if (request.method !== 'GET') return response.end();
      if (file) response.setHeader('content-type', types.get(path) ?? '');
      return response.writeHead(file ? 200 : 404).end(file);
    }
    const body = request.method === 'POST' ? await json(request) : {};
    const result = await answer(
      new URL(request.url!, AUTH_URL),
      body as Record<string, unknown>,
      request.headers.authorization?.replace('Bearer ', '') ?? '',
    );
    response.writeHead(result.status, {
      'content-type': 'application/json',
      ...(result.location && { location: result.location }),
    });
    response.end(result.body && JSON.stringify(result.body));
  })().catch((error: Error) => response.writeHead(500).end(error.message));
}).listen(AUTH_PORT);
