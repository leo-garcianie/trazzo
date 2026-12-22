import { HttpStatus } from '@nestjs/common';
import type {
  Author,
  CreateComment,
  CreateThread,
  Thread,
} from '@trazzo/contracts';
import { sql } from 'kysely';
import { notify } from '../activity/notify.js';
import { recordActivity, type Where } from '../activity/record.js';
import type { Tx } from '../database/schema.js';
import { AppError } from '../errors/app-error.js';
import { conflict } from '../projects/piece-moves.js';
import { requireMember } from '../projects/project-access.js';
import { notFound } from '../workspaces/roles.js';

/** What a conversation needs to know about its piece. */
type Piece = { id: string; assignee_id: string | null; created_by: string };

export function actorColumns(where: Where) {
  return 'clientId' in where
    ? ({ actor_kind: 'client', actor_client_id: where.clientId } as const)
    : ({ actor_kind: 'person', actor_profile_id: where.profileId } as const);
}

export function toAuthor(row: {
  actor_kind: 'person' | 'client';
  actor_profile_id: string | null;
  actor_client_id: string | null;
  person_name: string | null;
  client_name: string | null;
}): Author {
  return row.actor_kind === 'client'
    ? {
        kind: 'client',
        id: row.actor_client_id!,
        fullName: row.client_name ?? '',
      }
    : {
        kind: 'person',
        id: row.actor_profile_id!,
        fullName: row.person_name ?? '',
      };
}

export async function readThreads(
  tx: Tx,
  filter: { pieceId: string; onlyShared?: boolean } | { id: string },
): Promise<Thread[]> {
  const threads = await tx
    .selectFrom('app.comment_threads')
    .$if('id' in filter, (q) =>
      q.where('id', '=', (filter as { id: string }).id),
    )
    .$if('pieceId' in filter, (q) =>
      q.where('piece_id', '=', (filter as { pieceId: string }).pieceId),
    )
    .$if('onlyShared' in filter && filter.onlyShared === true, (q) =>
      q.where('visibility', '=', 'shared'),
    )
    .orderBy('created_at')
    .orderBy('id')
    .selectAll()
    .execute();
  if (threads.length === 0) return [];
  const comments = await tx
    .selectFrom('app.comments as c')
    .leftJoin('app.profiles as p', 'p.id', 'c.actor_profile_id')
    .leftJoin('app.clients as k', 'k.id', 'c.actor_client_id')
    .where(
      'c.thread_id',
      'in',
      threads.map(({ id }) => id),
    )
    .orderBy('c.created_at')
    .orderBy('c.id')
    .select([
      'c.id',
      'c.thread_id',
      'c.body',
      'c.actor_kind',
      'c.actor_profile_id',
      'c.actor_client_id',
      'p.full_name as person_name',
      'k.name as client_name',
      'c.created_at',
      'c.edited_at',
      'c.deleted_at',
      sql<string[]>`array(select m.profile_id from app.comment_mentions m
        where m.comment_id = c.id)`.as('mentions'),
    ])
    .execute();
  return threads.map((thread) => ({
    id: thread.id,
    pieceId: thread.piece_id,
    anchor: toAnchor(thread),
    visibility: thread.visibility,
    resolvedAt: thread.resolved_at?.toISOString() ?? null,
    comments: comments
      .filter(({ thread_id }) => thread_id === thread.id)
      .map((comment) => ({
        id: comment.id,
        author: toAuthor(comment),
        body: comment.deleted_at ? null : comment.body,
        mentions: comment.deleted_at ? [] : comment.mentions,
        createdAt: comment.created_at.toISOString(),
        editedAt: comment.edited_at?.toISOString() ?? null,
      })),
  }));
}

function toAnchor(thread: {
  anchor: 'general' | 'point' | 'text';
  asset_version_id: string | null;
  point_x: string | null;
  point_y: string | null;
  quoted_text: string | null;
  text_start: number | null;
  text_end: number | null;
}): Thread['anchor'] {
  if (thread.anchor === 'point') {
    return {
      type: 'point',
      assetVersionId: thread.asset_version_id!,
      x: Number(thread.point_x),
      y: Number(thread.point_y),
    };
  }
  if (thread.anchor === 'text') {
    return {
      type: 'text',
      quote: thread.quoted_text!,
      start: thread.text_start,
      end: thread.text_end,
    };
  }
  return { type: 'general' };
}

export async function startThread(
  tx: Tx,
  piece: Piece,
  where: Where,
  { anchor, visibility, ...comment }: CreateThread,
) {
  const { id } = await tx
    .insertInto('app.comment_threads')
    .values({
      piece_id: piece.id,
      visibility,
      anchor: anchor.type,
      ...(await anchorColumns(tx, piece.id, anchor)),
    })
    .returning('id')
    .executeTakeFirstOrThrow();
  const commentId = await addComment(tx, piece, where, id, comment);
  return { id, commentId };
}

async function anchorColumns(
  tx: Tx,
  pieceId: string,
  anchor: CreateThread['anchor'],
) {
  if (anchor.type === 'general') return {};
  if (anchor.type === 'point') {
    const { assetVersionId, x, y } = anchor;
    const version = await tx
      .selectFrom('app.asset_versions as v')
      .innerJoin('app.assets as a', 'a.id', 'v.asset_id')
      .where('v.id', '=', assetVersionId)
      .where('a.piece_id', '=', pieceId)
      .select('v.id')
      .executeTakeFirst();
    if (!version) throw notFound('Version');
    return { asset_version_id: version.id, point_x: x, point_y: y };
  }
  const document = await tx
    .selectFrom('app.documents')
    .where('piece_id', '=', pieceId)
    .select('search_text')
    .executeTakeFirst();
  const { start, quote } = anchor;
  const end = start + quote.length;
  if (document?.search_text.slice(start, end) !== quote) {
    throw conflict('thread.text_changed', 'That text is not there anymore');
  }
  return { quoted_text: quote, text_start: start, text_end: end };
}

export async function addComment(
  tx: Tx,
  piece: Piece,
  where: Where,
  threadId: string,
  { body, mentions }: CreateComment,
) {
  const people = [...new Set(mentions)];
  for (const person of people)
    await requireMember(tx, where.workspaceId, person);
  const before = await tx
    .selectFrom('app.comments')
    .where('thread_id', '=', threadId)
    .where('actor_profile_id', 'is not', null)
    .select('actor_profile_id')
    .distinct()
    .execute();
  const { id } = await tx
    .insertInto('app.comments')
    .values({ thread_id: threadId, body, ...actorColumns(where) })
    .returning('id')
    .executeTakeFirstOrThrow();
  if (people.length > 0) {
    await tx
      .insertInto('app.comment_mentions')
      .values(people.map((person) => ({ comment_id: id, profile_id: person })))
      .execute();
  }
  const event = await recordActivity(tx, where, 'comment.created', {
    threadId,
  });
  await notify(tx, event, 'mention', people);
  await notify(tx, event, 'reply', [
    piece.assignee_id,
    // A client does not know whom to mention, so someone always hears.
    'clientId' in where ? piece.created_by : null,
    ...before.map(({ actor_profile_id }) => actor_profile_id),
  ]);
  return id;
}

/** Text of a comment that is gone cannot be changed. */
export function deletedComment() {
  return new AppError(
    HttpStatus.CONFLICT,
    'comment.deleted',
    'The comment was deleted',
  );
}
