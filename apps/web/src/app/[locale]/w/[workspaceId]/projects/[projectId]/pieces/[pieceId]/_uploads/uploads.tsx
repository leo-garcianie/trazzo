'use client';

import type { CreateAsset, Piece } from '@trazzo/contracts';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type ReactNode,
} from 'react';
import { send } from '@/browser/api';
import { upload } from '@/browser/upload';
import { Button } from '@/components/button/button';
import { ConfirmDialog } from '@/components/dialog/confirm-dialog';
import { ACCEPT, formatOf, titleOf, whatIsWrong } from '@/files/pick-file';
import { GenerateImages } from '../_images/generate-images';
import { Queue, type Item } from './queue';
import { UploadItem } from './upload-item';
import styles from './uploads.module.css';

/** A new file, or a new version of one. */
export type Task = { file: File; assetId?: string };

const UploadsContext = createContext<(assetId: string) => void>(() => {});

/** To choose the new version of a file. */
export const useNewVersion = () => useContext(UploadsContext);

/** The files of a piece, and the place to send more. */
export function Uploads({
  piece: { id: pieceId, projectId, kind, status },
  workspaceId,
  children,
}: {
  piece: Pick<Piece, 'id' | 'projectId' | 'kind' | 'status'>;
  workspaceId: string;
  children: ReactNode;
}) {
  const t = useTranslations('uploads');
  const router = useRouter();
  const many = useRef<HTMLInputElement>(null);
  const one = useRef<HTMLInputElement>(null);
  const target = useRef<string>(undefined);
  const [items, setItems] = useState<Item<Task>[]>([]);
  const [sent, setSent] = useState<string | null>(null);
  const [over, setOver] = useState(false);
  /** What waits for a yes, because the piece is approved. */
  const [asking, setAsking] = useState<Task[] | null>(null);
  const [queue] = useState(
    () =>
      new Queue<Task>(
        async ({ file, assetId }, onProgress) => {
          const place = { workspaceId, projectId };
          const { data, error } = await upload(file, place, onProgress);
          if (error !== null) return error;
          if (assetId)
            return send('POST', `/assets/${assetId}/versions`, {
              fileId: data.id,
            });
          const { width, height } = data;
          const size = width && height ? { width, height } : undefined;
          return send('POST', `/pieces/${pieceId}/assets`, {
            fileId: data.id,
            name: titleOf(file.name),
            format: kind === 'creative' ? formatOf(size) : undefined,
          } satisfies CreateAsset);
        },
        setItems,
        ({ file }) => {
          setSent(file.name);
          router.refresh();
        },
      ),
  );

  const sending = items.some(({ error }) => error === null);
  useEffect(() => {
    if (!sending) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [sending]);

  const start = (tasks: Task[]) =>
    queue.add(tasks.map((task) => ({ task, error: whatIsWrong(task.file) })));

  function add(files: FileList | null, assetId?: string) {
    const tasks = [...(files ?? [])].map((file) => ({ file, assetId }));
    if (tasks.length === 0) return;
    if (status === 'approved') setAsking(tasks);
    else start(tasks);
  }

  function pick(event: ChangeEvent<HTMLInputElement>, assetId?: string) {
    add(event.target.files, assetId);
    // So the same file can be chosen again.
    event.target.value = '';
  }

  const drag = (event: DragEvent, over: boolean) => {
    if (!event.dataTransfer.types.includes('Files')) return;
    event.preventDefault();
    setOver(over);
  };

  return (
    <div
      className={over ? styles.over : styles.uploads}
      onDragOver={(event) => drag(event, true)}
      onDragLeave={(event) => {
        // It also says so when moving over what is inside.
        const to = event.relatedTarget as Node | null;
        if (!event.currentTarget.contains(to)) drag(event, false);
      }}
      onDrop={(event) => {
        drag(event, false);
        add(event.dataTransfer.files);
      }}
    >
      <div className={styles.add}>
        <Button variant="secondary" onClick={() => many.current?.click()}>
          {t('upload')}
        </Button>
        {kind === 'creative' && (
          <GenerateImages
            piece={{ id: pieceId, projectId, status }}
            workspaceId={workspaceId}
          />
        )}
        <p className={styles.hint}>{t('hint')}</p>
      </div>
      <input
        ref={many}
        type="file"
        multiple
        hidden
        accept={ACCEPT}
        aria-label={t('upload')}
        onChange={(event) => pick(event)}
      />
      <input
        ref={one}
        type="file"
        hidden
        accept={ACCEPT}
        aria-label={t('newVersion')}
        onChange={(event) => pick(event, target.current)}
      />
      <p role="status" className="visually-hidden">
        {sent && t('sent', { name: sent })}
      </p>
      {items.length > 0 && (
        <ul aria-label={t('list')} className={styles.items}>
          {items.map((item) => (
            <UploadItem
              key={item.id}
              item={item}
              onRetry={() => queue.retry(item.id)}
              onRemove={() => queue.remove(item.id)}
            />
          ))}
        </ul>
      )}
      <UploadsContext
        value={(assetId) => {
          target.current = assetId;
          one.current?.click();
        }}
      >
        {children}
      </UploadsContext>
      {asking && (
        <ConfirmDialog
          title={t('approvedTitle')}
          text={t('approvedText')}
          labels={{
            cancel: t('cancel'),
            confirm: t('upload'),
            pending: t('upload'),
            failed: '',
          }}
          run={() => Promise.resolve(null)}
          onDone={() => start(asking)}
          onClose={() => setAsking(null)}
        />
      )}
    </div>
  );
}
