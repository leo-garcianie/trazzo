import { useRef, useState, useTransition } from 'react';
import { Button } from '@/components/button/button';
import { Dialog } from './dialog';
import styles from './dialog.module.css';

/** Asks before something that is hard to undo. */
export function ConfirmDialog({
  title,
  text,
  labels,
  run,
  onDone,
  onClose,
}: {
  title: string;
  text: string;
  labels: Record<'cancel' | 'confirm' | 'pending', string> & {
    failed: string | ((error: string) => string);
  };
  /** Answers null, or what went wrong. */
  run: () => Promise<string | null>;
  onDone: () => void;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const confirm = () =>
    start(async () => {
      const error = await run();
      setError(error);
      if (error) return;
      dialog.current?.close();
      onDone();
    });
  return (
    <Dialog
      ref={dialog}
      title={title}
      describedBy="confirm-text"
      onClose={onClose}
    >
      <p id="confirm-text" className={styles.text}>
        {text}
      </p>
      {error && !pending && (
        <p role="alert" className={styles.error}>
          {typeof labels.failed === 'string'
            ? labels.failed
            : labels.failed(error)}
        </p>
      )}
      <footer className={styles.footer}>
        <Button variant="secondary" onClick={() => dialog.current?.close()}>
          {labels.cancel}
        </Button>
        <Button disabled={pending} onClick={confirm}>
          {pending ? labels.pending : labels.confirm}
        </Button>
      </footer>
    </Dialog>
  );
}
