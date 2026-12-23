import { useRouter } from 'next/navigation';
import { useEffect, useEffectEvent } from 'react';
import { listen } from '@/browser/live';

/** Several changes that come together are asked for once. */
const WAIT = 200;

/** Shows what other people change. */
export function useLivePieces(
  projectId: string,
  /** If the change is not on the screen yet. */
  isNew: (id: string, revision: number) => boolean,
) {
  const router = useRouter();
  const refresh = useEffectEvent(() => router.refresh());
  const matters = useEffectEvent(isNew);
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
        if (matters(String(id), Number(revision))) update();
      },
      update,
    );
    return () => {
      clearTimeout(timer);
      stop();
    };
  }, [projectId]);
}
