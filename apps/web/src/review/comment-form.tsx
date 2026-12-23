import { useTranslations } from 'next-intl';
import {
  useId,
  useRef,
  useState,
  useTransition,
  type ReactNode,
  type SubmitEvent,
} from 'react';
import { Button } from '@/components/button/button';
import { Menu } from '@/components/menu/menu';
import { addMention, type Person } from './mentions';
import styles from './comments.module.css';

const ERRORS: Record<string, 'textChanged' | 'nameless'> = {
  'thread.text_changed': 'textChanged',
  'share.identity_required': 'nameless',
};

/** To write a comment, a reply or a correction. */
export function CommentForm({
  label,
  submit,
  initial,
  autoFocus,
  about,
  people = [],
  onSend,
  onCancel,
  children,
}: {
  label: string;
  submit: string;
  initial?: string;
  autoFocus?: boolean;
  /** What it talks about. */
  about?: ReactNode;
  /** Who can be mentioned. */
  people?: Person[];
  /** Answers null, or what went wrong. */
  onSend: (body: string, form: FormData) => Promise<string | null>;
  onCancel?: () => void;
  children?: ReactNode;
}) {
  const t = useTranslations('comments');
  const box = useRef<HTMLTextAreaElement>(null);
  const menu = useId();
  const [failed, setFailed] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function send(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const body = (values.get('body') as string).trim();
    if (!body) return;
    start(async () => {
      const error = await onSend(body, values);
      setFailed(error);
      // What did not arrive stays written.
      if (!error) form.reset();
    });
  }

  return (
    <form onSubmit={send} className={styles.form}>
      {about}
      <label className={styles.field}>
        {label}
        <textarea
          ref={box}
          name="body"
          rows={3}
          required
          maxLength={5000}
          defaultValue={initial}
          // Only when it appears because they asked for it.
          autoFocus={autoFocus}
          className={styles.input}
        />
      </label>
      {children}
      {people.length > 0 && (
        <div className={styles.mention}>
          <span aria-hidden="true">{t('mention')}</span>
          <Menu
            id={menu}
            label={t('mention')}
            options={people.map((person) => ({
              text: person.fullName,
              run: () => addMention(box.current!, person),
            }))}
          />
        </div>
      )}
      {failed && !pending && (
        <p role="alert" className={styles.error}>
          {t(ERRORS[failed] ?? 'failed')}
        </p>
      )}
      <div className={styles.actions}>
        {onCancel && (
          <Button variant="secondary" onClick={onCancel}>
            {t('cancel')}
          </Button>
        )}
        <Button type="submit" variant="secondary" disabled={pending}>
          {pending ? t('saving') : submit}
        </Button>
      </div>
    </form>
  );
}
