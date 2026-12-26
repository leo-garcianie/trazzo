import type { Comment } from '@trazzo/contracts';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { send } from '@/browser/api';
import { Avatar } from '@/components/avatar/avatar';
import { ConfirmDialog } from '@/components/dialog/confirm-dialog';
import { Menu } from '@/components/menu/menu';
import { useMoment } from '@/projects/use-moment';
import { CommentForm } from './comment-form';
import { cutMentions, type Person } from './mentions';
import styles from './comments.module.css';

export function CommentItem({
  comment: { id, author, body, mentions, createdAt, editedAt },
  people,
  timezone,
  canChange,
  onDeleted,
}: {
  comment: Comment;
  people: Person[];
  timezone?: string;
  canChange: boolean;
  onDeleted: () => void;
}) {
  const t = useTranslations('comments');
  const router = useRouter();
  const moment = useMoment(timezone);
  const [open, setOpen] = useState<'edit' | 'delete' | null>(null);
  if (body === null) return <p className={styles.none}>{t('deleted')}</p>;

  const menu = `comment-${id}`;
  const close = () => {
    setOpen(null);
    document.getElementById(menu)?.focus();
  };
  async function edit(body: string) {
    const error = await send('PATCH', `/comments/${id}`, { body });
    if (error) return error;
    router.refresh();
    close();
    return null;
  }

  return (
    <div className={styles.comment}>
      <Avatar id={author.id} name={author.fullName} />
      <div className={styles.said}>
        <p className={styles.facts}>
          <strong>{author.fullName}</strong>
          {author.kind === 'client' && (
            <span className={styles.tag}>{t('client')}</span>
          )}
          <time dateTime={createdAt}>{moment(createdAt)}</time>
          {editedAt && <span>{t('edited')}</span>}
        </p>
        {open === 'edit' ? (
          <CommentForm
            label={t('yourComment')}
            submit={t('save')}
            initial={body}
            autoFocus
            onSend={edit}
            onCancel={close}
          />
        ) : (
          <p className={styles.body}>
            {cutMentions(
              body,
              people.filter(({ profileId }) => mentions.includes(profileId)),
            ).map(({ text, person }, index) =>
              person ? <strong key={index}>{text}</strong> : text,
            )}
          </p>
        )}
      </div>
      {canChange && (
        <Menu
          id={menu}
          label={t('options')}
          options={[
            { text: t('edit'), run: () => setOpen('edit') },
            { text: t('delete'), run: () => setOpen('delete') },
          ]}
        />
      )}
      {open === 'delete' && (
        <ConfirmDialog
          title={t('deleteTitle')}
          text={t('deleteText')}
          labels={{
            cancel: t('cancel'),
            confirm: t('delete'),
            pending: t('deleting'),
            failed: t('failed'),
          }}
          run={() => send('DELETE', `/comments/${id}`)}
          onDone={() => {
            router.refresh();
            onDeleted();
          }}
          onClose={close}
        />
      )}
    </div>
  );
}
