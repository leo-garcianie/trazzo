import type { Piece } from '@trazzo/contracts';
import { useRouter } from 'next/navigation';
import { startTransition, useOptimistic, useRef, useState } from 'react';
import { send } from '@/browser/api';
import { movePiece } from './order';

export type Outcome = { piece: Piece; status: Piece['status']; error?: string };

/** Moves pieces at once, and puts them back if the API says no. */
export function useMoves(saved: Piece[]) {
  const router = useRouter();
  const [pieces, show] = useOptimistic(saved, movePiece);
  const [outcome, setOutcome] = useState<Outcome>();
  const last = useRef<Promise<unknown>>(Promise.resolve());

  function move(piece: Piece, status: Piece['status'], afterId: string | null) {
    startTransition(async () => {
      show({ id: piece.id, status, afterId });
      // One at a time: each one counts on the one before.
      const answer = last.current.then(() =>
        send(`/pieces/${piece.id}/move`, {
          ...{ status, afterId, revision: piece.revision },
        }),
      );
      last.current = answer;
      const error = (await answer) ?? undefined;
      startTransition(() => {
        if (error || status !== piece.status)
          setOutcome({ piece, status, error });
        // Whatever happened, this is how it is now.
        router.refresh();
      });
    });
  }

  return { pieces, move, outcome };
}
