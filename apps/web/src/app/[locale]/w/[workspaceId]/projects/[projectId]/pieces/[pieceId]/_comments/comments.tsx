'use client';

import type { Thread } from '@trazzo/contracts';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { send } from '@/browser/api';
import { CommentForm } from './comment-form';
import { Conversation } from './conversation';
import { useFragment } from './fragment';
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
  const form = useRef<HTMLDivElement>(null);
  const { fragment, choose } = useFragment();
  const [said, setSaid] = useState<Said | null>(null);

  // It may be far from the text, below it in a phone.
  useEffect(() => {
    if (fragment) form.current?.querySelector('textarea')?.focus();
  }, [fragment]);

  async function start(body: string, form: FormData) {
    const visibility = form.has('share') ? 'shared' : 'internal';
    const path = `/pieces/${pieceId}/threads`;
    const error = await send('POST', path, {
      body,
      visibility,
      ...(fragment && { anchor: { type: 'text', ...fragment } }),
    });
    if (!error) choose(null);
    // If the text is another one now, they need to see it.
    if (!error || error === 'thread.text_changed') router.refresh();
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
        <div ref={form}>
          <CommentForm
            label={t('new')}
            submit={t('comment')}
            onSend={start}
            about={
              fragment && (
                <div className={styles.fragment}>
                  <blockquote className={styles.quote}>
                    {fragment.quote}
                  </blockquote>
                  <button
                    type="button"
                    className={styles.link}
                    onClick={() => {
                      choose(null);
                      form.current?.querySelector('textarea')?.focus();
                    }}
                  >
                    {t('wholePiece')}
                  </button>
                </div>
              )
            }
          >
            <label className={styles.share}>
              <input type="checkbox" name="share" />
              {t('share')}
            </label>
          </CommentForm>
        </div>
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
