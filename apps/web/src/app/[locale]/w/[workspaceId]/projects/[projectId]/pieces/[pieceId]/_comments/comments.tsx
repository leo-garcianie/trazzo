'use client';

import type { Thread } from '@trazzo/contracts';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import { send } from '@/browser/api';
import { CommentForm } from './comment-form';
import { Conversation } from './conversation';
import styles from './comments.module.css';

export type Said = 'saidResolved' | 'saidReopened' | 'saidDeleted';

export function Comments({
  pieceId,
  threads,
  names,
  me,
  timezone,
  canComment,
  canResolve,
}: {
  pieceId: string;
  threads: Thread[];
  /** The file of each version. */
  names: Record<string, string>;
  /** Who is looking: only they change what they wrote. */
  me: string;
  timezone: string;
  canComment: boolean;
  canResolve: boolean;
}) {
  const t = useTranslations('comments');
  const router = useRouter();
  const title = useRef<HTMLHeadingElement>(null);
  const [said, setSaid] = useState<Said | null>(null);

  async function start(body: string, form: FormData) {
    const visibility = form.has('share') ? 'shared' : 'internal';
    const path = `/pieces/${pieceId}/threads`;
    const error = await send('POST', path, { body, visibility });
    if (!error) router.refresh();
    return error;
  }

  // What is left of a conversation when everyone deletes what they said.
  const alive = threads.filter(({ comments }) =>
    comments.some(({ body }) => body !== null),
  );
  const open = alive.filter(({ resolvedAt }) => !resolvedAt);
  const resolved = alive.filter(({ resolvedAt }) => resolvedAt);
  const show = (thread: Thread) => (
    <Conversation
      key={thread.id}
      thread={thread}
      about={
        thread.anchor.type === 'point'
          ? names[thread.anchor.assetVersionId]
          : undefined
      }
      me={me}
      timezone={timezone}
      canComment={canComment}
      canResolve={canResolve}
      onMoved={(said) => {
        setSaid(said);
        // The button they used is no longer where it was.
        title.current?.focus();
      }}
    />
  );
  return (
    <section aria-labelledby="comments" className={styles.comments}>
      <h2 id="comments" ref={title} tabIndex={-1} className={styles.heading}>
        {t('title')}
      </h2>
      <p role="status" className="visually-hidden">
        {said && t(said)}
      </p>
      {alive.length === 0 && <p className={styles.none}>{t('none')}</p>}
      {open.map(show)}
      {canComment && (
        <CommentForm label={t('new')} submit={t('comment')} onSend={start}>
          <label className={styles.share}>
            <input type="checkbox" name="share" />
            {t('share')}
          </label>
        </CommentForm>
      )}
      {resolved.length > 0 && (
        <details className={styles.resolved}>
          <summary>{t('resolved', { count: resolved.length })}</summary>
          {resolved.map(show)}
        </details>
      )}
    </section>
  );
}
