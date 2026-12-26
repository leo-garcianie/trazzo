import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import type { Going } from '@/server/actions';

/**
 * What an action of the server answered: an error, or where to go. The browser
 * goes there, because a redirect of the action makes Next ask itself for the
 * page, and some hosts do that without passing through the proxy.
 */
export function useAnswer<Error extends string>(answer: Error | Going | null) {
  const router = useRouter();
  const to = typeof answer === 'object' ? answer?.to : undefined;
  useEffect(() => {
    if (to) router.push(to);
  }, [to, router]);
  return {
    error: typeof answer === 'string' ? answer : null,
    going: to !== undefined,
  };
}
