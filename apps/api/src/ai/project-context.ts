import type { AiMessage, Locale } from '@trazzo/contracts';
import { sql } from 'kysely';
import type { Tx } from '../database/schema.js';

const MAX_LETTERS = 60_000;

/**
 * What Trazzo IA reads: the project as this person sees it, because the
 * queries run with their permissions. Never amounts, comments or clients.
 */
export async function readContext(
  tx: Tx,
  projectId: string,
  profileId: string,
) {
  const project = await tx
    .selectFrom('app.projects as p')
    .leftJoin('app.brand_kits as k', 'k.id', 'p.brand_kit_id')
    .leftJoin('app.profiles as l', 'l.id', 'p.lead_id')
    .where('p.id', '=', projectId)
    .select([
      'p.name',
      'p.due_on as dueOn',
      'p.content_locale as locale',
      'l.full_name as lead',
      'k.voice',
      // Where the person is: at night it may be tomorrow for the server.
      sql<string>`(select (now() at time zone timezone)::date::text
        from app.profiles where id = ${profileId})`.as('today'),
    ])
    .executeTakeFirstOrThrow();
  const rows = await tx
    .selectFrom('app.pieces as p')
    .leftJoin('app.documents as d', 'd.piece_id', 'p.id')
    .leftJoin('app.profiles as a', 'a.id', 'p.assignee_id')
    .where('p.project_id', '=', projectId)
    .where('p.deleted_at', 'is', null)
    .select([
      'p.id',
      'p.kind',
      'p.title',
      'p.summary',
      'p.status',
      'p.starts_on as startsOn',
      'p.due_on as dueOn',
      'a.full_name as assignee',
      'd.search_text as text',
    ])
    // What was written last matters the most, if not everything fits.
    .orderBy(sql`d.updated_at desc nulls last`)
    .orderBy('p.position')
    .orderBy('p.id')
    .execute();

  const sources: AiMessage['sources'] = [];
  const texts: { title: string; text: string }[] = [];
  const unread: string[] = [];
  let room = MAX_LETTERS;
  for (const { id, title, text } of rows) {
    if (!text) continue;
    if (text.length > room) {
      unread.push(title);
      continue;
    }
    room -= text.length;
    texts.push({ title, text });
    sources.push({ pieceId: id, title });
  }
  const { locale, voice, today, ...details } = project;
  const context = JSON.stringify({
    today,
    project: details,
    brandVoice: voice || null,
    pieces: rows.map(({ id: _, text: __, ...piece }) => piece),
    texts,
    unread,
  });
  return { context, sources, locale: locale as Locale, voice: voice ?? '' };
}
