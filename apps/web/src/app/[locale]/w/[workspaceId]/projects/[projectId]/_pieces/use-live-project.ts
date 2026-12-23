import { useRouter } from 'next/navigation';
import { useEffect, useEffectEvent } from 'react';
import { listen } from '@/browser/live';

/** Several changes that come together are asked for once. */
const WAIT = 200;

type Payload = Record<string, unknown>;

/** Shows what other people change in a project. */
export function useLiveProject(
  projectId: string,
  /** For each event, if it brings something that is not on the screen yet. */
  events: Record<string, (payload: Payload) => boolean>,
) {
  const router = useRouter();
  const refresh = useEffectEvent(() => router.refresh());
  const names = useEffectEvent(() => Object.keys(events));
  const matters = useEffectEvent((event: string, payload: Payload) =>
    events[event](payload),
  );
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const update = () => {
      clearTimeout(timer);
      timer = setTimeout(refresh, WAIT);
    };
    const stop = listen(
      `project:${projectId}`,
      names(),
      (event, payload) => {
        if (matters(event, payload)) update();
      },
      update,
    );
    return () => {
      clearTimeout(timer);
      stop();
    };
  }, [projectId]);
}
