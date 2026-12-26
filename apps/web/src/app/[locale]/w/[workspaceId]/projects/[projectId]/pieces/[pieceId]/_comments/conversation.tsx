import type { Thread } from '@trazzo/contracts';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useRef, useState, useTransition } from 'react';
import { send } from '@/browser/api';
import { CommentForm } from './comment-form';
import { CommentItem } from './comment-item';
import type { Said } from './comments';
import styles from './comments.module.css';

export function Conversation({
  thread,
  about,
  me,
  timezone,
  canComment,
  canResolve,
  onMoved,
}: {
  thread: Thread;
  /** The file it talks about. */
  about?: string;
  me: string;
  timezone: string;
  canComment: boolean;
  canResolve: boolean;
  /** Its place in the page changed. */
  onMoved: (said: Said) => void;
}) {
  const t = useTranslations('comments');
  const router = useRouter();
  const replyButton = useRef<HTMLButtonElement>(null);
  const [replying, setReplying] = useState(false);
  const [failed, setFailed] = useState(false);
  const [pending, start] = useTransition();
  const { id, anchor, visibility, resolvedAt, comments } = thread;
  const shared = visibility === 'shared';

  function stopReplying() {
    setReplying(false);
    replyButton.current?.focus();
  }

  async function reply(body: string) {
    const error = await send('POST', `/threads/${id}/comments`, { body });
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
    <article className={styles.thread}>
      {(shared || about) && (
        <p className={styles.facts}>
          {shared && <span className={styles.tag}>{t('shared')}</span>}
          {about && <span>{t('about', { name: about })}</span>}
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
          autoFocus
          onSend={reply}
          onCancel={stopReplying}
        />
      )}
    </article>
  );
}
