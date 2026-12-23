'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useEffectEvent } from 'react';
import { listen } from '@/browser/live';

/** Shows at once that something new arrived for this person. */
export function LiveNotifications({ profileId }: { profileId: string }) {
  const router = useRouter();
  const refresh = useEffectEvent(() => router.refresh());
  useEffect(() => {
    let connected = false;
    return listen(
      `profile:${profileId}`,
      ['notification.created'],
      refresh,
      () => {
        // The first time, the page has just arrived with everything.
        if (connected) refresh();
        connected = true;
      },
    );
  }, [profileId]);
  return null;
}
