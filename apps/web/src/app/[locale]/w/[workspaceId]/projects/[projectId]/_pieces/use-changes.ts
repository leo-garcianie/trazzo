import type { Piece } from '@trazzo/contracts';
import { useRouter } from 'next/navigation';
import { startTransition, useOptimistic, useRef, useState } from 'react';
import { send } from '@/browser/api';
import { changePieces, type Dates, type Move } from './order';

/** What to say about the last change. Without `status`, it was its dates. */
export type Outcome = {
  piece: Piece;
  status?: Piece['status'];
  error?: string;
};

/** Shows each change at once, and takes it back if the API says no. */
export function useChanges(saved: Piece[]) {
  const router = useRouter();
  const [pieces, show] = useOptimistic(saved, changePieces);
  const [outcome, setOutcome] = useState<Outcome>();
  const last = useRef<Promise<unknown>>(Promise.resolve());

  function change(
    piece: Piece,
    { id, ...values }: Move | Dates,
    request: () => Promise<string | null>,
  ) {
    startTransition(async () => {
      show({ id, ...values } as Move | Dates);
      // One at a time: each one counts on the one before.
      const answer = last.current.then(request);
      last.current = answer;
      const error = (await answer) ?? undefined;
      const status = 'status' in values ? values.status : undefined;
      startTransition(() => {
        // A new order in the same column is seen, and needs no words.
        if (error || status !== piece.status)
          setOutcome({ piece, status, error });
        // Whatever happened, this is how it is now.
        router.refresh();
      });
    });
  }

  function move(piece: Piece, status: Piece['status'], afterId: string | null) {
    const { id, revision } = piece;
    change(piece, { id, status, afterId }, () =>
      send('POST', `/pieces/${id}/move`, { status, afterId, revision }),
    );
  }

  function setDates(
    piece: Piece,
    { startsOn, dueOn }: Pick<Piece, 'startsOn' | 'dueOn'>,
  ) {
    const { id, revision } = piece;
    change(piece, { id, startsOn, dueOn }, () =>
      send('PATCH', `/pieces/${id}`, { startsOn, dueOn, revision }),
    );
  }

  return { pieces, move, setDates, outcome };
}
