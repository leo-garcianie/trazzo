import { randomUUID } from 'node:crypto';
import type { Server } from 'node:http';
import type { INestApplication } from '@nestjs/common';
import { errorSchema, meSchema } from '@trazzo/contracts';
import { generateKeyPair, UnsecuredJWT, type CryptoKey } from 'jose';
import request from 'supertest';
import { DatabaseService } from './../src/database/database.service.js';
import { createTestApp, signSession } from './app.js';

describe('GET /me (e2e)', () => {
  let app: INestApplication<Server>;
  let key: CryptoKey;

  beforeAll(async () => {
    ({ app, privateKey: key } = await createTestApp());
  });
  afterAll(() => app.close());

  const getMe = (token: string) =>
    request(app.getHttpServer())
      .get('/api/v1/me')
      .set('Authorization', `Bearer ${token}`);

  it('creates the profile and a workspace on the first visit', async () => {
    const id = randomUUID();
    const metadata = { full_name: ' Inés Robles ', locale: 'en' };
    const res = await getMe(await signSession(key, id, { metadata }));
    expect(res.status).toBe(200);
    expect(meSchema.parse(res.body)).toMatchObject({
      profile: { id, fullName: 'Inés Robles', jobTitle: null, locale: 'en' },
      workspaces: [{ name: 'Inés Robles', currency: 'MXN', role: 'owner' }],
    });
  });

  it('returns the same data on later visits', async () => {
    const token = await signSession(key, randomUUID());
    const first = await getMe(token);
    const second = await getMe(token);
    expect(second.body).toEqual(first.body);
  });

  it('creates one workspace when two tabs arrive at once', async () => {
    const token = await signSession(key, randomUUID());
    await Promise.all([getMe(token), getMe(token)]);
    expect(meSchema.parse((await getMe(token)).body).workspaces).toHaveLength(
      1,
    );
  });

  it('only shows my workspaces', async () => {
    const mine = meSchema.parse(
      (await getMe(await signSession(key, randomUUID()))).body,
    );
    const theirs = meSchema.parse(
      (await getMe(await signSession(key, randomUUID()))).body,
    );
    expect(mine.workspaces[0].id).not.toBe(theirs.workspaces[0].id);
    expect(theirs.workspaces).toHaveLength(1);
  });

  it.each([
    ['nothing', {}, 'ines', 'es'],
    ['odd values', { full_name: 7, locale: 'fr' }, 'ines', 'es'],
    ['a very long name', { name: 'x'.repeat(500) }, 'x'.repeat(120), 'es'],
  ])('copes when the account brings %s', async (_, metadata, name, locale) => {
    const res = await getMe(await signSession(key, randomUUID(), { metadata }));
    expect(meSchema.parse(res.body).profile).toMatchObject({
      fullName: name,
      locale,
    });
  });

  it('closes the door to a deleted account', async () => {
    const profileId = randomUUID();
    const token = await signSession(key, profileId);
    await getMe(token).expect(200);
    await app
      .get(DatabaseService)
      .actAs({ role: 'app_member', profileId }, (tx) =>
        tx
          .updateTable('app.profiles')
          .set({ deleted_at: new Date() })
          .where('id', '=', profileId)
          .execute(),
      );
    await getMe(token).expect(401);
  });

  describe('rejects a session', () => {
    const id = randomUUID();
    const forged = async () =>
      signSession((await generateKeyPair('ES256')).privateKey, id);
    it.each<[string, () => string | Promise<string>]>([
      ['that is not one', () => 'hello'],
      ['signed by someone else', forged],
      ['without signature', () => new UnsecuredJWT({ sub: id }).encode()],
      ['that expired', () => signSession(key, id, { expires: '-1m' })],
      [
        'from another project',
        () =>
          signSession(key, id, { issuer: 'https://other.supabase.co/auth/v1' }),
      ],
      [
        'for another audience',
        () => signSession(key, id, { audience: 'anon' }),
      ],
      ['without a person', () => signSession(key, 'nobody')],
    ])('%s', async (_, token) => {
      const res = await getMe(await token());
      expect(res.status).toBe(401);
      expect(errorSchema.parse(res.body).code).toBe('auth.required');
    });

    it('that is missing', async () => {
      await request(app.getHttpServer()).get('/api/v1/me').expect(401);
    });
  });
});
