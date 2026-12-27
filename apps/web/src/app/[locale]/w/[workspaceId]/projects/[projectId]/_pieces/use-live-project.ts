import { useRouter } from 'next/navigation';
import { useEffect, useEffectEvent } from 'react';
import type { z } from 'zod';
import { ask } from '@/browser/api';
import { listen } from '@/browser/live';

/** Several changes that come together are asked for once. */
const WAIT = 200;

type Payload = Record<string, unknown>;

/** Something of the API, as it is on the screen. */
export type Seen = { path: string; schema: z.ZodType; data: unknown };

async function isOld({ path, schema, data }: Seen) {
  const now = await ask('GET', path, schema);
  return JSON.stringify(now.data) !== JSON.stringify(data);
}

/** Shows what other people change in a project. */
export function useLiveProject(
  projectId: string,
  /** For each event, if it brings something that is not on the screen yet. */
  events: Record<string, (payload: Payload) => boolean>,
  /** What could have changed while nobody was listening. */
  seen: Seen[],
) {
  const router = useRouter();
  const refresh = useEffectEvent(() => router.refresh());
  const names = useEffectEvent(() => Object.keys(events));
  const matters = useEffectEvent((event: string, payload: Payload) =>
    events[event](payload),
  );
  // Asking for the page again throws away every page that the browser keeps,
  // so it is only done if something is really different.
  const catchUp = useEffectEvent(async () => {
    if ((await Promise.all(seen.map(isOld))).includes(true)) router.refresh();
  });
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
      () => void catchUp(),
    );
    return () => {
      clearTimeout(timer);
      stop();
    };
  }, [projectId]);
}
