import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';

/** Runs a change, and shows the page again with it. */
export function useSend() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  /** `change` answers null, or the code of what went wrong. */
  const run = (change: () => Promise<string | null>, onDone?: () => void) =>
    start(async () => {
      const error = await change();
      setError(error);
      if (error) return;
      onDone?.();
      router.refresh();
    });
  return { run, pending, error: pending ? null : error };
}
