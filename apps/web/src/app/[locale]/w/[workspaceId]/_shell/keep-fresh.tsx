'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { takeChanged } from '@/browser/changes';

/**
 * The browser keeps the last pages for a while: next.config.ts. After a change
 * they may be old, so the next one is shown at once and asked for again.
 */
export function KeepFresh() {
  const router = useRouter();
  const path = usePathname();
  useEffect(() => {
    if (takeChanged()) router.refresh();
  }, [path, router]);
  return null;
}
