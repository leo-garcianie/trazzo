import type { Compilable } from 'kysely';
import type { Tx } from './schema.js';

/**
 * Runs several queries of a transaction without waiting for each answer: all
 * of them take one trip. PostgreSQL runs them in order, and if one fails, so
 * do the next ones, so the error that comes out is the first.
 */
export async function sendTogether(tx: Tx, queries: Compilable[]) {
  const compiled = queries.map((query) => query.compile());
  await tx
    .getExecutor()
    .provideConnection((connection) =>
      Promise.all(compiled.map((query) => connection.executeQuery(query))),
    );
}
