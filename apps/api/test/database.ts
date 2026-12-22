import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { PGlite, type Transaction } from '@electric-sql/pglite';
import type { TestProject } from 'vitest/node';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';
import { PARSERS } from './../src/database/connection.js';
import type { Identity } from './../src/database/database.service.js';

// From apps/api, where every script runs.
const MIGRATIONS = resolve('../../supabase/migrations');

const options = { extensions: { pg_trgm }, parsers: PARSERS };

/** Applies every migration to PostgreSQL running inside this process. */
export async function migrate() {
  const db = new PGlite(options);
  // The parts of Supabase that the migrations use. A live update is a row in
  // realtime.messages, as in the real one.
  await db.exec(`
    create schema auth;
    create table auth.users (id uuid primary key, email text,
      is_anonymous boolean not null default false,
      created_at timestamptz default now());
    grant usage on schema auth to public;
    grant all on auth.users to public;
    create role authenticated;
    create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
    create schema storage;
    create table storage.buckets (
      id text primary key, name text, public boolean, file_size_limit bigint);
    create schema realtime;
    grant usage on schema realtime to public;
    create table realtime.messages (
      topic text, extension text, payload jsonb, event text, private boolean);
    alter table realtime.messages enable row level security;
    grant select on realtime.messages to authenticated;
    create function realtime.topic() returns text language sql stable as
      $$ select nullif(current_setting('realtime.topic', true), '') $$;
    create function realtime.send(payload jsonb, event text, topic text, private boolean)
      returns void language sql as $$ insert into realtime.messages
        values (topic, 'broadcast', payload, event, private) $$;`);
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
