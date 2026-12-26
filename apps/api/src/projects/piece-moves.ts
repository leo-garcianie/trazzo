import { HttpStatus } from '@nestjs/common';
import {
  PIECE_MOVES,
  type PieceKind,
  type PieceStatus,
} from '@trazzo/contracts';
import { sql } from 'kysely';
import { recordActivity, type Where } from '../activity/record.js';
import { saveVersion } from '../documents/save-version.js';
import type { Tx } from '../database/schema.js';
import { AppError } from '../errors/app-error.js';

export const NEXT_REVISION = {
  revision: sql<number>`revision + 1`,
  updated_at: sql<Date>`now()`,
};

type Move = {
  piece: { id: string; kind: PieceKind; status: PieceStatus };
  to: PieceStatus;
  profileId: string;
  requiresClientApproval: boolean;
};

/** Checks the change of status and does what comes with it. */
export async function changeStatus(tx: Tx, move: Move) {
  const { piece, to, profileId, requiresClientApproval } = move;
  // Asking for changes is a review, not a move.
  const allowed: readonly PieceStatus[] = PIECE_MOVES[piece.status];
  if (!allowed.includes(to)) {
    throw conflict('piece.invalid_move', 'This change is not allowed', {
      from: piece.status,
      to,
    });
  }
  if (to === 'in_review') await sendToReview(tx, piece);
  if (to === 'approved') {
    if (requiresClientApproval) {
      throw conflict(
        'piece.client_approval_required',
        'Only the client can approve in this project',
      );
    }
    await approve(tx, piece, profileId);
  }
  // Withdrawing keeps what was already approved. Reopening starts again.
  if (to === 'draft' && piece.status !== 'in_review') {
    await forgetApproval(tx, piece.id);
  }
}

export function conflict(
  code: string,
  message: string,
  details?: Record<string, unknown>,
) {
  return new AppError(HttpStatus.CONFLICT, code, message, details);
}

function isDocument(kind: PieceKind) {
  return kind === 'copy' || kind === 'brief';
}

async function sendToReview(tx: Tx, { id, kind }: Move['piece']) {
  if (!isDocument(kind)) {
    if ((await latestReadyVersions(tx, id)).length === 0) throw empty();
    // Whoever sends it again says the changes are done.
    await tx
      .updateTable('app.assets')
      .set({ status: 'pending' })
      .where('piece_id', '=', id)
      .where('status', '=', 'changes_requested')
      .execute();
    return;
  }
  const document = await tx
    .selectFrom('app.documents')
    .where('piece_id', '=', id)
    // An image without words is something to review too.
    .where(
      sql<boolean>`(search_text <> ''
        or jsonb_path_exists(content, 'strict $.**.attrs.fileId'))`,
    )
    .select('piece_id')
    .executeTakeFirst();
  if (!document) throw empty();
  await saveVersion(tx, id);
}

function empty() {
  return conflict('piece.empty', 'It needs content to be reviewed');
}

/** Signs every variation that was still waiting, or the document. */
async function approve(tx: Tx, { id, kind }: Move['piece'], profileId: string) {
  const review = {
    piece_id: id,
    decision: 'approved',
    actor_kind: 'person',
    actor_profile_id: profileId,
  } as const;
  if (isDocument(kind)) {
    // What gets approved is this exact text, whatever is written later.
    const version = await saveVersion(tx, id);
    await tx
      .insertInto('app.reviews')
      .values({ ...review, document_version_id: version })
      .execute();
    return;
  }
  const versions = await latestReadyVersions(tx, id);
  const pending = versions.filter(({ status }) => status !== 'approved');
  if (pending.length === 0) return;
  await tx
    .insertInto('app.reviews')
    .values(
      pending.map((version) => ({
        ...review,
        asset_version_id: version.id,
      })),
    )
    .execute();
  await tx
    .updateTable('app.assets')
    .set({ status: 'approved' })
    .where(
      'id',
      'in',
      pending.map(({ asset_id }) => asset_id),
    )
    .execute();
}

/**
 * Closes a review once every variation has an answer: approved if all are, or
 * back to the drafts if there is something to change or nothing left.
 */
export async function settleReview(
  tx: Tx,
  piece: { id: string; project_id: string; status: PieceStatus },
  where: Where,
) {
  const assets = await tx
    .selectFrom('app.assets')
    .where('piece_id', '=', piece.id)
    .select('status')
    .execute();
  if (assets.some(({ status }) => status === 'pending')) return;
  const approved =
    assets.length > 0 && assets.every(({ status }) => status === 'approved');
  if (!approved) return backToDraft(tx, piece, where);
  await approvePiece(tx, piece, where);
}

export async function approvePiece(
  tx: Tx,
  piece: { id: string; project_id: string; status: PieceStatus },
  where: Where,
) {
  await putLast(tx, piece, 'approved');
  const change = { from: piece.status, to: 'approved' } as const;
  await recordActivity(tx, where, 'piece.moved', change);
}

/** An approved text goes back to the drafts when it changes. */
export async function loseApproval(
  tx: Tx,
  piece: { id: string; project_id: string; status: PieceStatus },
  where: Where,
) {
  await forgetApproval(tx, piece.id);
  await backToDraft(tx, piece, where);
}

export async function backToDraft(
  tx: Tx,
  piece: { id: string; project_id: string; status: PieceStatus },
  where: Where,
) {
  await putLast(tx, piece, 'draft');
  const change = { from: piece.status, to: 'draft' } as const;
  await recordActivity(tx, where, 'piece.moved', change);
}

/** Changes the column of a piece that nobody dragged. */
export async function putLast(
  tx: Tx,
  piece: { id: string; project_id: string },
  status: Exclude<PieceStatus, 'delivered'>,
) {
  await tx
    .updateTable('app.pieces')
    .set({
      status,
      position: sql<number>`(select coalesce(max(position), 0) + 1
        from app.pieces where project_id = ${piece.project_id}
        and status = ${status})`,
    })
    .set(NEXT_REVISION)
    .where('id', '=', piece.id)
    .execute();
}

async function forgetApproval(tx: Tx, pieceId: string) {
  await tx
    .updateTable('app.reviews')
    .set({ superseded_at: sql<Date>`now()` })
    .where('piece_id', '=', pieceId)
    .where('superseded_at', 'is', null)
    .execute();
  await tx
    .updateTable('app.assets')
    .set({ status: 'pending' })
    .where('piece_id', '=', pieceId)
    .execute();
}

function latestReadyVersions(tx: Tx, pieceId: string) {
  return tx
    .selectFrom('app.assets as a')
    .innerJoin('app.asset_versions as v', 'v.asset_id', 'a.id')
    .innerJoin('app.files as f', 'f.id', 'v.file_id')
    .where('a.piece_id', '=', pieceId)
    .where('f.status', '=', 'ready')
    .distinctOn('a.id')
    .orderBy('a.id')
    .orderBy('v.number', 'desc')
    .select(['v.id', 'v.asset_id', 'a.status'])
    .execute();
}
