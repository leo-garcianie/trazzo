import type { Piece } from '@trazzo/contracts';
import { useRouter } from 'next/navigation';
import { useEffect, useEffectEvent } from 'react';
import { listen } from '@/browser/live';

/** Several changes that come together are asked for once. */
const WAIT = 200;

/** Shows what other people change. */
export function useLivePieces(projectId: string, pieces: Piece[]) {
  const router = useRouter();
  const refresh = useEffectEvent(() => router.refresh());
  // Their own changes also come back, and are already on the screen.
  const isKnown = useEffectEvent((id: unknown, revision: unknown) =>
    pieces.some(
      (piece) => piece.id === id && piece.revision >= Number(revision),
    ),
  );
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const update = () => {
      clearTimeout(timer);
      timer = setTimeout(refresh, WAIT);
    };
    const stop = listen(
      `project:${projectId}`,
      'piece.changed',
      ({ id, revision }) => {
        if (!isKnown(id, revision)) update();
      },
      update,
    );
    return () => {
      clearTimeout(timer);
      stop();
    };
  }, [projectId]);
}
