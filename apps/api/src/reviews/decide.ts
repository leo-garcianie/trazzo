import type { CreateReview, Review } from '@trazzo/contracts';
import { sql } from 'kysely';
import { notify } from '../activity/notify.js';
import { recordActivity, type Where } from '../activity/record.js';
import type { Tx } from '../database/schema.js';
import { saveVersion } from '../documents/save-version.js';
import type { LockedPiece } from '../projects/piece-access.js';
import {
  approvePiece,
  backToDraft,
  conflict,
  settleReview,
} from '../projects/piece-moves.js';
import { notFound } from '../workspaces/roles.js';
import { actorColumns, startThread, toAuthor } from './threads.js';

type Context = {
  piece: LockedPiece;
  project: { requiresClientApproval: boolean };
  where: Where;
};

/** Signs a decision about exactly what the person saw. */
export async function decide(
  tx: Tx,
  { piece, project, where }: Context,
  review: CreateReview,
) {
  if (piece.status !== 'in_review') {
    throw conflict('piece.not_in_review', 'The piece is not in review', {
      status: piece.status,
    });
  }
  const subject = await findSubject(tx, piece.id, review);
  const { decision, comment } = review;
  const isClient = 'clientId' in where;

  let commentId: string | null = null;
  if (comment) {
    const thread = await startThread(tx, piece, where, {
      anchor: { type: 'general' },
      visibility: isClient ? 'shared' : 'internal',
      body: comment,
      mentions: [],
    });
    commentId = thread.commentId;
  }
  // When the project waits for the client, the team can approve too, but only
  // the client closes it.
  const counts =
    isClient || decision !== 'approved' || !project.requiresClientApproval;
  if (counts) {
    await tx
      .updateTable('app.reviews')
      .set({ superseded_at: sql<Date>`now()` })
      .where('superseded_at', 'is', null)
      .where('piece_id', '=', piece.id)
      .$if(subject.assetVersionId !== null, (q) =>
        q.where('asset_version_id', '=', subject.assetVersionId),
      )
      .execute();
  }
  const { id } = await tx
    .insertInto('app.reviews')
    .values({
      piece_id: piece.id,
      asset_version_id: subject.assetVersionId,
      document_version_id: subject.documentVersionId,
      decision,
      comment_id: commentId,
      ...actorColumns(where),
    })
    .returning('id')
    .executeTakeFirstOrThrow();
  const event = await recordActivity(tx, where, `review.${decision}`, {
    assetId: subject.assetId,
  });
  await notify(tx, event, 'review', [piece.assignee_id, piece.created_by]);

  if (!counts) return id;
  if (subject.assetId) {
    await tx
      .updateTable('app.assets')
      .set({ status: decision })
      .where('id', '=', subject.assetId)
      .execute();
    await settleReview(tx, piece, where);
  } else if (decision === 'approved') {
    await approvePiece(tx, piece, where);
  } else {
    await backToDraft(tx, piece, where);
  }
  return id;
}

async function findSubject(
  tx: Tx,
  pieceId: string,
  { assetVersionId, documentRevision }: CreateReview,
) {
  if (assetVersionId === undefined) {
    const document = await tx
      .selectFrom('app.documents')
      .where('piece_id', '=', pieceId)
      .select('revision')
      .executeTakeFirst();
    if (!document) throw notFound('Document');
    if (document.revision !== documentRevision) throw outdated();
    const documentVersionId = await saveVersion(tx, pieceId);
    return { assetId: null, assetVersionId: null, documentVersionId };
  }
  const version = await tx
    .selectFrom('app.asset_versions as v')
    .innerJoin('app.assets as a', 'a.id', 'v.asset_id')
    .where('v.id', '=', assetVersionId)
    .where('a.piece_id', '=', pieceId)
    .select([
      'v.asset_id',
      sql<boolean>`v.number = (select max(number) from app.asset_versions
        where asset_id = v.asset_id)`.as('current'),
    ])
    .executeTakeFirst();
  if (!version) throw notFound('Version');
  if (!version.current) throw outdated();
  return { assetId: version.asset_id, assetVersionId, documentVersionId: null };
}

function outdated() {
  return conflict('review.outdated', 'There is a newer version to review');
}

export async function readReviews(tx: Tx, pieceId: string): Promise<Review[]> {
  const rows = await tx
    .selectFrom('app.reviews as r')
    .leftJoin('app.profiles as p', 'p.id', 'r.actor_profile_id')
    .leftJoin('app.clients as k', 'k.id', 'r.actor_client_id')
    .leftJoin('app.comments as c', 'c.id', 'r.comment_id')
    .where('r.piece_id', '=', pieceId)
    .orderBy('r.created_at', 'desc')
    .orderBy('r.id')
    .select([
      'r.id',
      'r.decision',
      'r.asset_version_id',
      'r.document_version_id',
      'r.actor_kind',
      'r.actor_profile_id',
      'r.actor_client_id',
      'p.full_name as person_name',
      'k.name as client_name',
      'c.thread_id',
      'r.superseded_at',
      'r.created_at',
    ])
    .execute();
  return rows.map((row) => ({
    id: row.id,
    decision: row.decision,
    author: toAuthor(row),
    assetVersionId: row.asset_version_id,
    documentVersionId: row.document_version_id,
    threadId: row.thread_id,
    current: row.superseded_at === null,
    createdAt: row.created_at.toISOString(),
  }));
}
