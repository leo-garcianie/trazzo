import { useTranslations } from 'next-intl';
import {
  useState,
  useTransition,
  type ReactNode,
  type SubmitEvent,
} from 'react';
import { Button } from '@/components/button/button';
import styles from './comments.module.css';

/** To write a comment, a reply or a correction. */
export function CommentForm({
  label,
  submit,
  initial,
  autoFocus,
  onSend,
  onCancel,
  children,
}: {
  label: string;
  submit: string;
  initial?: string;
  autoFocus?: boolean;
  /** Answers null, or what went wrong. */
  onSend: (body: string, form: FormData) => Promise<string | null>;
  onCancel?: () => void;
  children?: ReactNode;
}) {
  const t = useTranslations('comments');
  const [failed, setFailed] = useState(false);
  const [pending, start] = useTransition();

  function send(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const body = (values.get('body') as string).trim();
    if (!body) return;
    start(async () => {
      const error = await onSend(body, values);
      setFailed(error !== null);
      // What did not arrive stays written.
      if (!error) form.reset();
    });
  }

  return (
    <form onSubmit={send} className={styles.form}>
      <label className={styles.field}>
        {label}
        <textarea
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
      {failed && !pending && (
        <p role="alert" className={styles.error}>
          {t('failed')}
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
