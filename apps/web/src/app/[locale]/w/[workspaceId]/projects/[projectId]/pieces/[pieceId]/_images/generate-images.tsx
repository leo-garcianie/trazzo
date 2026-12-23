import type { Piece } from '@trazzo/contracts';
import { useTranslations } from 'next-intl';
import { useRef, useState } from 'react';
import { Button } from '@/components/button/button';
import { Dialog } from '@/components/dialog/dialog';
import { AskImages } from './ask-images';
import { ChooseImages } from './choose-images';
import { useKeptRequest } from './kept-request';

/** Asks Trazzo IA for images, and chooses which ones stay in the piece. */
export function GenerateImages({
  piece,
  workspaceId,
}: {
  piece: Pick<Piece, 'id' | 'projectId' | 'status'>;
  workspaceId: string;
}) {
  const t = useTranslations('images');
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const [requestId, keep] = useKeptRequest(piece.id);
  const close = () => dialog.current?.close();
  return (
    <>
      <Button variant="secondary" onClick={() => setOpen(true)}>
        {t(requestId ? 'see' : 'generate')}
      </Button>
      {open && (
        <Dialog ref={dialog} title={t('title')} onClose={() => setOpen(false)}>
          {requestId ? (
            <ChooseImages
              key={requestId}
              requestId={requestId}
              piece={piece}
              onAgain={() => keep(null)}
              onDone={() => {
                keep(null);
                close();
              }}
              onClose={close}
            />
          ) : (
            <AskImages
              projectId={piece.projectId}
              workspaceId={workspaceId}
              onAsked={keep}
              onClose={close}
            />
          )}
        </Dialog>
      )}
    </>
  );
}
