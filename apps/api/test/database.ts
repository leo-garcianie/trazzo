import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { PGlite, type Transaction } from '@electric-sql/pglite';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';
import type { Identity } from './../src/database/database.service.js';

const MIGRATIONS = join(import.meta.dirname, '../../../supabase/migrations');

/** Every migration applied to PostgreSQL running inside this process. */
export async function createDatabase() {
  const db = new PGlite({ extensions: { pg_trgm } });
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
