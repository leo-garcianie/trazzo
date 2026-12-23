import {
  updatePieceSchema,
  type Piece,
  type UpdatePiece,
} from '@trazzo/contracts';
import { differences, readAmount } from '@/projects/differences';

/** What to send, with the revision it changes. Null if it is not valid. */
export function readChanges(piece: Piece, form: FormData): UpdatePiece | null {
  const get = (name: string) => form.get(name) as string;
  const { revision } = piece;
  const now = {
    title: get('title').trim(),
    summary: get('summary').trim(),
    assigneeId: get('assignee') || null,
    startsOn: get('starts') || null,
    dueOn: get('due') || null,
    costMinor: readAmount(get('cost')),
  };
  if (now.startsOn && now.dueOn && now.startsOn > now.dueOn) return null;
  const changes = differences<typeof now>(
    {
      title: piece.title,
      summary: piece.summary,
      assigneeId: piece.assignee?.id ?? null,
      startsOn: piece.startsOn,
      dueOn: piece.dueOn,
      costMinor: piece.cost?.amountMinor ?? null,
    },
    now,
  );
  if (Object.keys(changes).length === 0) return { revision };
  return updatePieceSchema.safeParse({ ...changes, revision }).data ?? null;
}
