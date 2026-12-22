import {
  createPiecesSchema,
  pieceKindSchema,
  type Member,
} from '@trazzo/contracts';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useRef, useState, useTransition, type SubmitEvent } from 'react';
import { send } from '@/browser/api';
import { Button } from '@/components/button/button';
import { Icon } from '@/components/icon/icon';
import { Select } from '@/components/select/select';
import { Dialog } from '@/components/dialog/dialog';
import styles from '@/components/dialog/dialog.module.css';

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
            <div className={styles.fields}>
              <label className={styles.wide}>
                {t('piece.fields.title')}
                <input
                  name="title"
                  required
                  pattern=".*\S.*"
                  maxLength={200}
                  autoComplete="off"
                  className={styles.input}
                />
              </label>
              <label>
                {t('piece.fields.kind')}
                <Select name="kind" defaultValue="brief">
                  {pieceKindSchema.options.map((kind) => (
                    <option key={kind} value={kind}>
                      {t(`piece.kind.${kind}`)}
                    </option>
                  ))}
                </Select>
              </label>
              <label>
                {t('piece.fields.assignee')}
                <Select name="assignee">
                  <option value="">{t('piece.unassigned')}</option>
                  {members.map(({ profileId, fullName }) => (
                    <option key={profileId} value={profileId}>
                      {fullName}
                    </option>
                  ))}
                </Select>
              </label>
              <label>
                {t('piece.fields.due')}
                <input name="due" type="date" className={styles.input} />
              </label>
              <label>
                {t('piece.fields.cost')}
                <input
                  name="cost"
                  type="number"
                  min="0"
                  step="0.01"
                  inputMode="decimal"
                  className={styles.input}
                />
              </label>
            </div>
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
    costMinor: get('cost') ? Math.round(Number(get('cost')) * 100) : null,
  };
}
