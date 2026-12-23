import type { Member, Piece } from '@trazzo/contracts';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { send } from '@/browser/api';
import { ConfirmDialog } from '@/components/dialog/confirm-dialog';
import { Menu } from '@/components/menu/menu';
import { EditPiece } from './edit-piece';

const BUTTON = 'piece-options';

export function ManagePiece({
  piece,
  members,
  onDeleted,
}: {
  piece: Piece;
  members: Member[];
  onDeleted: () => void;
}) {
  const t = useTranslations('managePiece');
  const [open, setOpen] = useState<'edit' | 'delete' | null>(null);
  const close = () => {
    setOpen(null);
    // The option that opened it is hidden again.
    document.getElementById(BUTTON)?.focus();
  };
  return (
    <>
      <Menu
        id={BUTTON}
        label={t('options')}
        options={[
          { text: t('edit'), run: () => setOpen('edit') },
          { text: t('delete'), run: () => setOpen('delete') },
        ]}
      />
      {open === 'edit' && (
        <EditPiece piece={piece} members={members} onClose={close} />
      )}
      {open === 'delete' && (
        <ConfirmDialog
          title={t('deleteTitle', { title: piece.title })}
          text={t('deleteText')}
          labels={{
            cancel: t('cancel'),
            confirm: t('delete'),
            pending: t('deleting'),
            failed: t('failed'),
          }}
          run={() => send('DELETE', `/pieces/${piece.id}`)}
          onDone={onDeleted}
          onClose={close}
        />
      )}
    </>
  );
}
