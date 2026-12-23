'use client';

import type { CreateReview } from '@trazzo/contracts';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useRef, useState, useTransition } from 'react';

import { Button } from '@/components/button/button';
import { RequestChanges } from './request-changes';
import { useReviewApi } from './review-api';
import styles from './review.module.css';

export type ReviewError = 'outdated' | 'not_in_review' | 'nameless' | 'failed';

const ERRORS: Record<string, ReviewError> = {
  'review.outdated': 'outdated',
  'piece.not_in_review': 'not_in_review',
  'share.identity_required': 'nameless',
};

export function ReviewActions({
  pieceId,
  name,
  subject,
  canReview,
  clientCloses,
}: {
  pieceId: string;
  /** When there are several to choose from. */
  name?: string;
  /** Exactly what the person is seeing. */
  subject: Pick<CreateReview, 'assetVersionId' | 'documentRevision'>;
  canReview: boolean;
  clientCloses: boolean;
}) {
  const t = useTranslations('review');
  const router = useRouter();
  const api = useReviewApi();
  const box = useRef<HTMLDivElement>(null);
  const [asking, setAsking] = useState(false);
  const [done, setDone] = useState<CreateReview['decision'] | null>(null);
  const [error, setError] = useState<ReviewError | null>(null);
  const [pending, start] = useTransition();

  async function decide(decision: CreateReview['decision'], comment?: string) {
    const review = { ...subject, decision, comment };
    const code = await api.review(pieceId, review);
    const error = code === null ? null : (ERRORS[code] ?? 'failed');
    setError(error);
    setDone(error ? null : decision);
    // What failed because of a change has to show that change.
    if (error !== 'failed' && error !== 'nameless') router.refresh();
    // The buttons go away, and the focus cannot go with them.
    if (!error) box.current?.focus();
    return error;
  }

  // Back in review, what they decided before is history.
  const result =
    done &&
    (clientCloses || !canReview) &&
    t(`done.${done === 'approved' && clientCloses ? 'noted' : done}`);
  return (
    <div ref={box} tabIndex={-1} className={styles.review}>
      {canReview && clientCloses && !done && (
        <p className={styles.note}>{t('clientCloses')}</p>
      )}
      {canReview && (
        <div className={styles.actions}>
          <Button
            disabled={pending}
            aria-label={name && t('approveNamed', { name })}
            onClick={() => start(async () => void (await decide('approved')))}
          >
            {t('approve')}
          </Button>
          <Button
            variant="secondary"
            disabled={pending}
            aria-label={name && t('requestNamed', { name })}
            onClick={() => setAsking(true)}
          >
            {t('request')}
          </Button>
        </div>
      )}
      {asking && (
        <RequestChanges
          title={name ? t('requestNamed', { name }) : t('request')}
          onSend={(comment) => decide('changes_requested', comment)}
          onClose={() => {
            setAsking(false);
            // Closing gave the focus to a button that is about to go.
            if (done) box.current?.focus();
          }}
        />
      )}
      {error && !asking && (
        <p role="alert" className={styles.error}>
          {t(`errors.${error}`)}
        </p>
      )}
      <p role="status" className={styles.done}>
        {result}
      </p>
    </div>
  );
}
