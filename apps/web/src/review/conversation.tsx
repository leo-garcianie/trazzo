import type { Thread } from '@trazzo/contracts';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useRef, useState, useTransition } from 'react';
import { send } from '@/browser/api';
import { CommentForm } from './comment-form';
import { CommentItem } from './comment-item';
import type { Said } from './comments';
import { readMentions, type Person } from './mentions';
import { useReviewApi } from './review-api';
import styles from './comments.module.css';

export function Conversation({
  thread,
  people,
  about,
  number,
  me,
  timezone,
  canComment,
  canResolve,
  onMoved,
}: {
  thread: Thread;
  people: Person[];
  /** The file it talks about. */
  about?: { name: string; href: string };
  /** The one of its point in the image. */
  number?: number;
  me: string | null;
  timezone?: string;
  canComment: boolean;
  canResolve: boolean;
  /** Its place in the page changed. */
  onMoved: (said: Said) => void;
}) {
  const t = useTranslations('comments');
  const router = useRouter();
  const api = useReviewApi();
  const replyButton = useRef<HTMLButtonElement>(null);
  const [replying, setReplying] = useState(false);
  const [failed, setFailed] = useState(false);
  const [pending, start] = useTransition();
  const { id, anchor, visibility, resolvedAt, comments } = thread;
  // For a client, all they see is.
  const shared = visibility === 'shared' && !api.isClient;

  function stopReplying() {
    setReplying(false);
    replyButton.current?.focus();
  }

  const others = people.filter(({ profileId }) => profileId !== me);
  async function reply(body: string) {
    const error = await api.reply(id, {
      body,
      mentions: readMentions(body, others),
    });
    if (error) return error;
    router.refresh();
    stopReplying();
    return null;
  }

  const resolve = () =>
    start(async () => {
      const resolved = !resolvedAt;
      const error = await send('PATCH', `/threads/${id}`, { resolved });
      setFailed(error !== null);
      if (error) return;
      router.refresh();
      onMoved(resolved ? 'saidResolved' : 'saidReopened');
    });

  return (
    <article
      // Next keeps the page before, hidden: there it would be repeated.
      id={number ? `thread-${id}` : undefined}
      className={styles.thread}
    >
      {(shared || about || number) && (
        <p className={styles.facts}>
          {number && (
            <a
              href={`#pin-${id}`}
              aria-label={t('toPoint', { number })}
              className={styles.number}
            >
              {number}
            </a>
          )}
          {shared && <span className={styles.tag}>{t('shared')}</span>}
          {about && (
            <Link href={`${about.href}#thread-${id}`}>
              {t('about', { name: about.name })}
            </Link>
          )}
        </p>
      )}
      {anchor.type === 'text' && (
        <blockquote className={styles.quote}>
          {anchor.start !== null && !resolvedAt ? (
            <a href={`#fragment-${id}`}>{anchor.quote}</a>
          ) : (
            anchor.quote
          )}
        </blockquote>
      )}
      {anchor.type === 'text' && anchor.start === null && (
        <p className={styles.none}>{t('fragmentGone')}</p>
      )}
      {comments.map((comment) => (
        <CommentItem
          key={comment.id}
          comment={comment}
          people={people}
          timezone={timezone}
          canChange={canComment && comment.author.id === me}
          onDeleted={() => onMoved('saidDeleted')}
        />
      ))}
      {canComment && (
        <div className={styles.links}>
          <button
            ref={replyButton}
            type="button"
            aria-expanded={replying}
            onClick={() => setReplying(!replying)}
            className={styles.link}
          >
            {t('reply')}
          </button>
          {canResolve && (
            <button
              type="button"
              disabled={pending}
              onClick={resolve}
              className={styles.link}
            >
              {t(resolvedAt ? 'reopen' : 'resolve')}
            </button>
          )}
        </div>
      )}
      {failed && !pending && (
        <p role="alert" className={styles.error}>
          {t('failed')}
        </p>
      )}
      {replying && (
        <CommentForm
          label={t(shared ? 'sharedReply' : 'yourReply')}
          submit={t('reply')}
          people={others}
          autoFocus
          onSend={reply}
          onCancel={stopReplying}
        />
      )}
    </article>
  );
}
