import type { Member, Piece } from '@trazzo/contracts';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useRef, useState, useTransition, type SubmitEvent } from 'react';
import { send } from '@/browser/api';
import { Button } from '@/components/button/button';
import { Dialog } from '@/components/dialog/dialog';
import styles from '@/components/dialog/dialog.module.css';
import { PieceFields } from '../../_pieces/piece-fields';
import { readChanges } from './changes';

export function EditPiece({
  piece: current,
  members,
  onClose,
}: {
  piece: Piece;
  members: Member[];
  onClose: () => void;
}) {
  const t = useTranslations('managePiece');
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  // As it was when they opened it. If someone changes it meanwhile, the API
  // says so instead of losing what they did.
  const [piece] = useState(current);
  const [error, setError] = useState<'failed' | 'conflict' | null>(null);
  const [pending, startSaving] = useTransition();

  function save(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const changes = readChanges(piece, new FormData(event.currentTarget));
    setError(changes ? null : 'failed');
    if (!changes) return;
    startSaving(async () => {
      // Besides the revision, which always goes.
      if (Object.keys(changes).length > 1) {
        const error = await send('PATCH', `/pieces/${piece.id}`, changes);
        const conflict = error === 'piece.revision_conflict';
        setError(conflict ? 'conflict' : error === null ? null : 'failed');
        if (error) return;
        router.refresh();
      }
      dialog.current?.close();
    });
  }

  return (
    <Dialog ref={dialog} title={t('edit')} onClose={onClose}>
      <form onSubmit={save}>
        <PieceFields piece={piece} members={members} />
        {error && !pending && (
          <p role="alert" className={styles.error}>
            {t(error)}
          </p>
        )}
        <footer className={styles.footer}>
          <Button variant="secondary" onClick={() => dialog.current?.close()}>
            {t('cancel')}
          </Button>
          <Button type="submit" disabled={pending}>
            {t(pending ? 'saving' : 'save')}
          </Button>
        </footer>
      </form>
    </Dialog>
  );
}
