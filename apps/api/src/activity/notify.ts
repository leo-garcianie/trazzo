import { sql } from 'kysely';
import type { Tx } from '../database/schema.js';

/**
 * Tells people about an entry of the activity. The database leaves out who
 * did it and who is no longer a member. The first reason is the one that
 * counts.
 */
export async function notify(
  tx: Tx,
  eventId: number,
  reason: 'mention' | 'assignment' | 'review' | 'reply',
  people: (string | null)[],
) {
  const known = people.filter((id) => id !== null);
  if (known.length === 0) return;
  await sql`select app.notify(${eventId}, ${reason}, ${known}::uuid[])`.execute(
    tx,
  );
}
