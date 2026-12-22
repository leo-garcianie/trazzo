import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { PGlite, type Transaction } from '@electric-sql/pglite';
import type { TestProject } from 'vitest/node';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';
import { PARSERS } from './../src/database/connection.js';
import type { Identity } from './../src/database/database.service.js';

const MIGRATIONS = join(import.meta.dirname, '../../../supabase/migrations');

const options = { extensions: { pg_trgm }, parsers: PARSERS };

/** Applies every migration to PostgreSQL running inside this process. */
async function migrate() {
  const db = new PGlite(options);
  // The part of Supabase Auth that the migrations use.
  await db.exec(`
    create schema auth;
    create table auth.users (id uuid primary key, email text);
    grant usage on schema auth to public;
    grant all on auth.users to public;`);
  for (const file of readdirSync(MIGRATIONS).sort()) {
    await db.exec(readFileSync(join(MIGRATIONS, file), 'utf8'));
  }
  return db;
}

/** Runs once before the tests, so that each file only has to copy it. */
export default async function setup({ provide }: TestProject) {
  const db = await migrate();
  const copy = await db.dumpDataDir('none');
  provide('database', Buffer.from(await copy.arrayBuffer()).toString('base64'));
  await db.close();
}

/** An empty database with every migration, only for whoever asks for it. */
export async function createDatabase() {
  const { inject } = await import('vitest');
  const copy = Buffer.from(inject('database'), 'base64');
  const db = new PGlite({ ...options, loadDataDir: new Blob([copy]) });
  await db.waitReady;
  return db;
}

declare module 'vitest' {
  export interface ProvidedContext {
    database: string;
  }
}

/** Runs as someone, with row permissions on, and undoes everything after. */
export async function actAs<T>(
  db: PGlite,
  who: Identity,
  run: (tx: Transaction) => Promise<T>,
): Promise<T> {
  return db.transaction(async (tx) => {
    const set = (name: string, value: string) =>
      tx.query('select set_config($1, $2, true)', [name, value]);
    if (who.role === 'app_member') await set('app.profile_id', who.profileId);
    if (who.role === 'app_client') {
      await set('app.share_link_id', who.linkId);
      await set('app.client_id', who.clientId);
    }
    await tx.exec(`set local role ${who.role}`);
    const result = await run(tx);
    await tx.rollback();
    return result;
  });
}
