import type { Server } from 'node:http';
import type { PGlite } from '@electric-sql/pglite';
import type { Type } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import {
  createLocalJWKSet,
  exportJWK,
  generateKeyPair,
  SignJWT,
  type CryptoKey,
} from 'jose';
import { Kysely, PGliteDialect } from 'kysely';
import { AppModule } from './../src/app.module.js';
import { SIGNING_KEYS } from './../src/access/session.js';
import { configureApp } from './../src/configure-app.js';
import { KYSELY } from './../src/database/database.service.js';
import { DemoContent } from './../src/demo/content.js';
import { FileStorage } from './../src/files/file-storage.js';
import { ImageModel } from './../src/ai/image-model.js';
import { TextModel } from './../src/ai/text-model.js';
import { Payments } from './../src/billing/payments.js';
import { createDatabase } from './database.js';
import { TEST_DEMO } from './demo-content.js';
import { FakeImageModel, FakeTextModel } from './ai.js';
import { FakePayments } from './payments.js';
import { FakeStorage } from './storage.js';

/** The real app, with an in-memory database and its own signing keys. */
export async function createTestApp(
  controllers: Type[] = [],
  database: Promise<PGlite> = createDatabase(),
) {
  const { publicKey, privateKey } = await generateKeyPair('ES256');
  const keys = createLocalJWKSet({ keys: [await exportJWK(publicKey)] });
  const dialect = new PGliteDialect({ pglite: await database });

  const storage = new FakeStorage();
  const textModel = new FakeTextModel();
  const imageModel = new FakeImageModel();
  const payments = new FakePayments();
  const module = await Test.createTestingModule({
    imports: [AppModule],
    controllers,
  })
    .overrideProvider(SIGNING_KEYS)
    .useValue(keys)
    .overrideProvider(FileStorage)
    .useValue(storage)
    .overrideProvider(TextModel)
    .useValue(textModel)
    .overrideProvider(ImageModel)
    .useValue(imageModel)
    .overrideProvider(Payments)
    .useValue(payments)
    .overrideProvider(DemoContent)
    .useValue(TEST_DEMO)
    .overrideProvider(KYSELY)
    .useValue(new Kysely({ dialect }))
    .compile();
  const app = module.createNestApplication<NestExpressApplication<Server>>({
    rawBody: true,
  });
  configureApp(app);
  await app.init();
  return { app, privateKey, storage, textModel, imageModel, payments };
}

/** A session like the ones Supabase issues. */
export function signSession(
  key: CryptoKey,
  sub: string,
  {
    email = 'ines@example.com',
    metadata = {},
    issuer = 'https://test.supabase.co/auth/v1',
    audience = 'authenticated',
    expires = '1h',
    anonymous = false,
  } = {},
) {
  return new SignJWT({
    email: anonymous ? '' : email,
    is_anonymous: anonymous,
    user_metadata: metadata,
  })
    .setProtectedHeader({ alg: 'ES256' })
    .setSubject(sub)
    .setIssuer(issuer)
    .setAudience(audience)
    .setExpirationTime(expires)
    .sign(key);
}
