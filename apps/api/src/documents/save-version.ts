import { sql } from 'kysely';
import type { Tx } from '../database/schema.js';

/** Keeps the current text in the history, if it is not there yet. */
export async function saveVersion(tx: Tx, pieceId: string) {
  const { rows } = await sql<{
    id: string | null;
  }>`select app.snapshot_document(${pieceId}) as id`.execute(tx);
  return rows[0].id;
}
