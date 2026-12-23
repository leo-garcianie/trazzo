'use client';

import { NextIntlClientProvider, useLocale } from 'next-intl';
import { useRouter } from 'next/navigation';
import {
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import { send } from '@/browser/api';
import { ReviewApiContext, type ReviewApi } from '@/review/review-api';
import { byLink } from './by-link';
import { IdentityDialog } from './identity-dialog';

const never = () => () => {};
const readTimezone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

/**
 * Sends what a client says with their link. The first time, the API asks who
 * they are: then this asks them, and sends it again.
 */
export function ClientReview({
  shareToken,
  children,
}: {
  shareToken: string;
  children: ReactNode;
}) {
  const router = useRouter();
  const locale = useLocale();
  // Without an account, only their browser knows what time it is for them.
  const timeZone = useSyncExternalStore(never, readTimezone, () => 'UTC');
  const [asking, setAsking] = useState(false);
  const answer = useRef<(known: boolean) => void>(undefined);

  const api = useMemo<ReviewApi>(() => {
    const headers = byLink(shareToken);
    const askWho = () =>
      new Promise<boolean>((resolve) => {
        answer.current = resolve;
        setAsking(true);
      });
    const act = async (path: string, body: object) => {
      const error = await send('POST', path, body, headers);
      if (error !== 'share.identity_required') return error;
      if (!(await askWho())) return error;
      return send('POST', path, body, headers);
    };
    return {
      isClient: true,
      comment: (pieceId, { body, anchor }) =>
        act(`/shared/pieces/${pieceId}/threads`, { body, anchor }),
      reply: (threadId, { body }) =>
        act(`/shared/threads/${threadId}/comments`, { body }),
      review: async (pieceId, review) => {
        const path = `/shared/pieces/${pieceId}/reviews`;
        const error = await act(path, review);
        // It goes back to the team, and they cannot see it any more.
        if (!error && review.decision === 'changes_requested')
          router.push(`/r/${shareToken}?sent=changes`);
        return error;
      },
    };
  }, [router, shareToken]);

  return (
    <NextIntlClientProvider locale={locale} timeZone={timeZone}>
      <ReviewApiContext value={api}>{children}</ReviewApiContext>
      {asking && (
        <IdentityDialog
          shareToken={shareToken}
          onClose={(known) => {
            setAsking(false);
            answer.current?.(known);
          }}
        />
      )}
    </NextIntlClientProvider>
  );
}
