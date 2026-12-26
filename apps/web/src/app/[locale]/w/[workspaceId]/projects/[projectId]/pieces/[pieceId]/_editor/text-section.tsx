'use client';

import {
  documentSchema,
  type Document,
  type PieceStatus,
} from '@trazzo/contracts';
import { useTranslations } from 'next-intl';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import {
  startTransition,
  useEffect,
  useRef,
  useState,
  useTransition,
  type ReactNode,
} from 'react';
import { ask } from '@/browser/api';
import { Button } from '@/components/button/button';
import { ConfirmDialog } from '@/components/dialog/confirm-dialog';
import type { Place } from './image-dialog';
import styles from './editor.module.css';

// It weighs more than the rest of the page, and most people only read.
const TextEditor = dynamic(() => import('./text-editor'), { ssr: false });

/** A text to read, until someone takes the turn to write it. */
export function TextSection({
  pieceId,
  place,
  status,
  writer,
  canWrite,
  timezone,
  children,
}: {
  pieceId: string;
  place: Place;
  status: PieceStatus;
  /** Who else is writing now. */
  writer: string | null;
  canWrite: boolean;
  timezone: string;
  /** What is seen when nobody writes here. */
  children: ReactNode;
}) {
  const t = useTranslations('editor');
  const router = useRouter();
  const button = useRef<HTMLDivElement>(null);
  const wrote = useRef(false);
  const [document, setDocument] = useState<Document | null>(null);
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState<'locked' | 'failed' | null>(null);
  const [pending, start] = useTransition();

  // The button they used comes back when they finish.
  useEffect(() => {
    if (document) wrote.current = true;
    else if (wrote.current) {
      wrote.current = false;
      button.current?.querySelector('button')?.focus();
    }
  }, [document]);

  async function takeTurn() {
    const path = `/pieces/${pieceId}/document/lock`;
    const { data, error } = await ask('POST', path, documentSchema);
    setDocument(data);
    setError(
      error === null ? null : error === 'document.locked' ? 'locked' : 'failed',
    );
    // It says who has the turn, or what changed.
    if (error) router.refresh();
    return error;
  }

  if (document)
    return (
      <TextEditor
        document={document}
        place={place}
        timezone={timezone}
        onSaved={() => {
          // It just lost its approval, and the page has to say so.
          if (status === 'approved') router.refresh();
        }}
        onClose={() =>
          startTransition(() => {
            router.refresh();
            setDocument(null);
          })
        }
      />
    );
  return (
    <>
      {canWrite && (
        <div ref={button} className={styles.start}>
          <Button
            variant="secondary"
            disabled={pending}
            onClick={() => {
              if (status === 'approved') setAsking(true);
              else start(async () => void (await takeTurn()));
            }}
          >
            {t(pending ? 'opening' : 'edit')}
          </Button>
          {writer ? (
            <p className={styles.writer}>{t('writer', { name: writer })}</p>
          ) : (
            error && (
              <p role="alert" className={styles.error}>
                {t(error)}
              </p>
            )
          )}
        </div>
      )}
      {asking && (
        <ConfirmDialog
          title={t('approvedTitle')}
          text={t('approvedText')}
          labels={{
            cancel: t('cancel'),
            confirm: t('edit'),
            pending: t('opening'),
            failed: t('failed'),
          }}
          run={takeTurn}
          onDone={() => {}}
          onClose={() => setAsking(false)}
        />
      )}
      {children}
    </>
  );
}
