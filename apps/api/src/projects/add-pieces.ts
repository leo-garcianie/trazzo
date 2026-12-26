import { randomUUID } from 'node:crypto';
import type { CreatePieces } from '@trazzo/contracts';
import { sql } from 'kysely';
import { notifyEach } from '../activity/notify.js';
import { recordActivities } from '../activity/record.js';
import type { Tx } from '../database/schema.js';

/**
 * Adds them at the end of the drafts, in the same order. One query per table:
 * there can be many, and someone is waiting.
 */
export async function addPieces(
  tx: Tx,
  project: { id: string; workspaceId: string },
  profileId: string,
  pieces: CreatePieces['pieces'],
  { byAi = false } = {},
) {
  // A project can start empty.
  if (pieces.length === 0) return [];
  const { last } = await tx
    .selectFrom('app.pieces')
    .where('project_id', '=', project.id)
    .where('status', '=', 'draft')
    .select(sql<number>`coalesce(max(position), 0)`.as('last'))
    .executeTakeFirstOrThrow();

  const added = pieces.map((piece) => ({ ...piece, id: randomUUID() }));
  await tx
    .insertInto('app.pieces')
    .values(
      added.map((piece, index) => ({
        id: piece.id,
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
      })),
    )
    .execute();

  const written = added.filter(
    ({ kind }) => kind === 'copy' || kind === 'brief',
  );
  if (written.length > 0) {
    await tx
      .insertInto('app.documents')
      .values(
        written.map(({ id }) => ({
          piece_id: id,
          content: { type: 'doc', content: [] },
          updated_by: profileId,
        })),
      )
      .execute();
  }

  const costs = added.flatMap(({ id, costMinor }) =>
    costMinor == null ? [] : [{ piece_id: id, amount_minor: costMinor }],
  );
  if (costs.length > 0) {
    const currency = await currencyOf(tx, project.workspaceId);
    await tx
      .insertInto('app.piece_costs')
      .values(costs.map((cost) => ({ ...cost, currency })))
      .execute();
  }

  const events = await recordActivities(
    tx,
    added.map(({ id }) => ({
      workspaceId: project.workspaceId,
      profileId,
      projectId: project.id,
      pieceId: id,
      byAi,
    })),
    'piece.created',
    {},
  );
  const people = new Map<string, string | null | undefined>(
    added.map(({ id, assigneeId }) => [id, assigneeId]),
  );
  await notifyEach(
    tx,
    events.flatMap(({ id, pieceId }) => {
      const person = people.get(pieceId!);
      return person ? [{ eventId: id, person }] : [];
    }),
    'assignment',
  );
  return added.map(({ id }) => id);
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
