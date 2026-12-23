import { createPiecesSchema, type Member } from '@trazzo/contracts';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useRef, useState, useTransition, type SubmitEvent } from 'react';
import { send } from '@/browser/api';
import { Button } from '@/components/button/button';
import { Icon } from '@/components/icon/icon';
import { Dialog } from '@/components/dialog/dialog';
import styles from '@/components/dialog/dialog.module.css';
import { readAmount } from '@/projects/differences';
import { PieceFields } from './piece-fields';

/** The button, and the window it opens. The new piece is a draft. */
export function AddPiece({
  projectId,
  members,
}: {
  projectId: string;
  members: Member[];
}) {
  const t = useTranslations();
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState(false);
  const [pending, startSaving] = useTransition();

  function save(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const pieces = createPiecesSchema.safeParse({
      pieces: [readPiece(new FormData(form))],
    });
    setFailed(!pieces.success);
    if (!pieces.success) return;
    startSaving(async () => {
      const error = await send(
        'POST',
        `/projects/${projectId}/pieces`,
        pieces.data,
      );
      setFailed(error !== null);
      if (error) return;
      dialog.current?.close();
      startSaving(() => router.refresh());
    });
  }

  return (
    <>
      <Button
        onClick={() => {
          setFailed(false);
          setOpen(true);
        }}
      >
        <Icon name="plus" />
        {t('addPiece.title')}
      </Button>
      {open && (
        <Dialog
          ref={dialog}
          title={t('addPiece.title')}
          onClose={() => setOpen(false)}
        >
          <form onSubmit={save}>
            <PieceFields members={members} />
            {failed && !pending && (
              <p role="alert" className={styles.error}>
                {t('addPiece.failed')}
              </p>
            )}
            <footer className={styles.footer}>
              <Button
                variant="secondary"
                onClick={() => dialog.current?.close()}
              >
                {t('addPiece.cancel')}
              </Button>
              <Button type="submit" disabled={pending}>
                {t(pending ? 'addPiece.pending' : 'addPiece.save')}
              </Button>
            </footer>
          </form>
        </Dialog>
      )}
    </>
  );
}

function readPiece(form: FormData) {
  const get = (name: string) => form.get(name) as string;
  return {
    title: get('title'),
    kind: get('kind'),
    assigneeId: get('assignee') || null,
    dueOn: get('due') || null,
    costMinor: readAmount(get('cost')),
  };
}
