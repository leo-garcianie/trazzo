import type { CreatePieces } from '@trazzo/contracts';
import { sql } from 'kysely';
import { notify } from '../activity/notify.js';
import { recordActivity } from '../activity/record.js';
import type { Tx } from '../database/schema.js';

/** Adds them at the end of the drafts, in the same order. */
export async function addPieces(
  tx: Tx,
  project: { id: string; workspaceId: string },
  profileId: string,
  pieces: CreatePieces['pieces'],
  { byAi = false } = {},
) {
  const { last } = await tx
    .selectFrom('app.pieces')
    .where('project_id', '=', project.id)
    .where('status', '=', 'draft')
    .select(sql<number>`coalesce(max(position), 0)`.as('last'))
    .executeTakeFirstOrThrow();

  const ids: string[] = [];
  for (const [index, piece] of pieces.entries()) {
    const { id } = await tx
      .insertInto('app.pieces')
      .values({
        project_id: project.id,
        kind: piece.kind,
        title: piece.title,
        summary: piece.summary,
        assignee_id: piece.assigneeId,
        starts_on: piece.startsOn,
        due_on: piece.dueOn,
        position: last + index + 1,
        made_with_ai: byAi,
        created_by: profileId,
      })
      .returning('id')
      .executeTakeFirstOrThrow();
    ids.push(id);
    if (piece.kind === 'copy' || piece.kind === 'brief') {
      await tx
        .insertInto('app.documents')
        .values({
          piece_id: id,
          content: { type: 'doc', content: [] },
          updated_by: profileId,
        })
        .execute();
    }
    await saveCost(tx, id, project.workspaceId, piece.costMinor);
    const event = await recordActivity(
      tx,
      {
        workspaceId: project.workspaceId,
        profileId,
        projectId: project.id,
        pieceId: id,
        byAi,
      },
      'piece.created',
      {},
    );
    await notify(tx, event, 'assignment', [piece.assigneeId ?? null]);
  }
  return ids;
}

/** Undefined leaves it as it is; null takes it away. */
export async function saveCost(
  tx: Tx,
  pieceId: string,
  workspaceId: string,
  amount: number | null | undefined,
) {
  if (amount === undefined) return;
  if (amount === null) {
    await tx
      .deleteFrom('app.piece_costs')
      .where('piece_id', '=', pieceId)
      .execute();
    return;
  }
  await tx
    .insertInto('app.piece_costs')
    .values({
      piece_id: pieceId,
      amount_minor: amount,
      currency: await currencyOf(tx, workspaceId),
    })
    .onConflict((conflict) =>
      conflict.column('piece_id').doUpdateSet({ amount_minor: amount }),
    )
    .execute();
}

export async function currencyOf(tx: Tx, workspaceId: string) {
  const { currency } = await tx
    .selectFrom('app.workspaces')
    .where('id', '=', workspaceId)
    .select('currency')
    .executeTakeFirstOrThrow();
  return currency;
}
