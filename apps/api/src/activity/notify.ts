import { sql } from 'kysely';
import type { Tx } from '../database/schema.js';

type Reason = 'mention' | 'assignment' | 'review' | 'reply';

/**
 * Tells people about an entry of the activity. The database leaves out who
 * did it and who is no longer a member. The first reason is the one that
 * counts.
 */
export async function notify(
  tx: Tx,
  eventId: number,
  reason: Reason,
  people: (string | null)[],
) {
  const known = people.filter((id) => id !== null);
  if (known.length === 0) return;
  await sql`select app.notify(${eventId}, ${reason}, ${known}::uuid[])`.execute(
    tx,
  );
}

/** Tells one person about each entry, with one query. */
export async function notifyEach(
  tx: Tx,
  entries: { eventId: number; person: string }[],
  reason: Reason,
) {
  if (entries.length === 0) return;
  const events = entries.map(({ eventId }) => eventId);
  const people = entries.map(({ person }) => person);
  await sql`
    select app.notify(event, ${reason}, array[person])
    from unnest(${events}::bigint[], ${people}::uuid[]) as entry (event, person)
  `.execute(tx);
}
