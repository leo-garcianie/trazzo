'use client';

import type { Thread } from '@trazzo/contracts';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

import { CommentForm } from './comment-form';
import { Conversation } from './conversation';
import { readMentions, type Person } from './mentions';
import { useReviewApi } from './review-api';
import { useTarget } from './target';
import { isAlive } from './threads';
import styles from './comments.module.css';

export type Said = 'saidResolved' | 'saidReopened' | 'saidDeleted';

export function Comments({
  pieceId,
  threads,
  people = [],
  files,
  pins,
  me,
  timezone,
  canComment,
  canResolve,
}: {
  pieceId: string;
  threads: Thread[];
  /** Who can be mentioned. A client does not know who there is. */
  people?: Person[];
  /** The file of each version, to go to it. */
  files?: Record<string, { name: string; href: string }>;
  /** The number of each conversation, if this is only about one image. */
  pins?: Record<string, number>;
  /** Who is looking: only they change what they wrote. */
  me: string | null;
  /** The one of the browser, for whoever has no account. */
  timezone?: string;
  canComment: boolean;
  canResolve: boolean;
}) {
  const t = useTranslations('comments');
  const router = useRouter();
  const api = useReviewApi();
  const title = useRef<HTMLHeadingElement>(null);
  const form = useRef<HTMLDivElement>(null);
  const { target, choose } = useTarget();
  const anchor = target?.anchor;
  const [said, setSaid] = useState<Said | null>(null);

  // It may be far from the text, below it in a phone.
  useEffect(() => {
    if (target?.ready) form.current?.querySelector('textarea')?.focus();
  }, [target]);

  const others = people.filter(({ profileId }) => profileId !== me);
  async function start(body: string, form: FormData) {
    const visibility = form.has('share') ? 'shared' : 'internal';
    const error = await api.comment(pieceId, {
      body,
      visibility,
      anchor,
      mentions: readMentions(body, others),
    });
    if (!error) choose(null);
    // If the text is another one now, they need to see it.
    if (!error || error === 'thread.text_changed') router.refresh();
    return error;
  }

  const alive = threads.filter(isAlive);
  const open = alive.filter(({ resolvedAt }) => !resolvedAt);
  const resolved = alive.filter(({ resolvedAt }) => resolvedAt);
  const show = (thread: Thread) => (
    <Conversation
      key={thread.id}
      thread={thread}
      people={people}
      about={
        thread.anchor.type === 'point'
          ? files?.[thread.anchor.assetVersionId]
          : undefined
      }
      number={pins?.[thread.id]}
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
      {canComment && (!pins || anchor) && (
        <div ref={form}>
          <CommentForm
            label={t('new')}
            people={others}
            submit={t('comment')}
            onSend={start}
            about={
              anchor?.type === 'text' ? (
                <div className={styles.fragment}>
                  <blockquote className={styles.quote}>
                    {anchor.quote}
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
              ) : (
                anchor && <p className={styles.none}>{t('onPoint')}</p>
              )
            }
          >
            {!api.isClient && (
              <label className={styles.share}>
                <input type="checkbox" name="share" />
                {t('share')}
              </label>
            )}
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
