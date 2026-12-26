import {
  imageRequestSchema,
  type CreateAsset,
  type File,
  type ImageRequest,
  type Piece,
} from '@trazzo/contracts';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, useTransition } from 'react';
import { toAiError } from '@/ai/ai-error';
import { AiProblem } from '@/ai/ai-problem';
import { ask, send } from '@/browser/api';
import { Button } from '@/components/button/button';
import dialogStyles from '@/components/dialog/dialog.module.css';
import { formatOf } from '@/files/pick-file';
import styles from './images.module.css';

const LOOK_EVERY = 2000;

/** The images as they arrive. What they do not choose is not added. */
export function ChooseImages({
  requestId,
  piece,
  onAgain,
  onDone,
  onClose,
}: {
  requestId: string;
  piece: Pick<Piece, 'id' | 'status'>;
  /** To ask for others. */
  onAgain: () => void;
  onDone: () => void;
  onClose: () => void;
}) {
  const t = useTranslations('images');
  const router = useRouter();
  const [request, setRequest] = useState<ImageRequest | null>(null);
  const [gone, setGone] = useState(false);
  const [chosen, setChosen] = useState<string[]>([]);
  const [failed, setFailed] = useState(false);
  const [pending, start] = useTransition();
  /** If one fails, the ones before it are not added again. */
  const added = useRef(new Set<string>());
  const working =
    !gone &&
    (!request || request.status === 'queued' || request.status === 'running');

  useEffect(() => {
    if (!working) return;
    let here = true;
    const look = async () => {
      const path = `/ai-requests/${requestId}`;
      const { data, error } = await ask('GET', path, imageRequestSchema);
      if (!here) return;
      if (data) setRequest(data);
      else if (error === 'resource.not_found') setGone(true);
    };
    void look();
    const timer = setInterval(() => void look(), LOOK_EVERY);
    return () => {
      here = false;
      clearInterval(timer);
    };
  }, [working, requestId]);

  const files = request?.files ?? [];
  const add = () =>
    start(async () => {
      for (const file of files) {
        if (!chosen.includes(file.id) || added.current.has(file.id)) continue;
        const path = `/pieces/${piece.id}/assets`;
        const error = await send('POST', path, toAsset(file, t('name')));
        if (error) return setFailed(true);
        added.current.add(file.id);
      }
      router.refresh();
      onDone();
    });

  return (
    <>
      <div className={styles.body}>
        <p role="status" className={styles.note}>
          {working
            ? t('working')
            : files.length > 0 && t('choose', { count: files.length })}
        </p>
        {files.length > 0 && (
          <ul className={styles.images}>
            {files.map(({ id }, index) => (
              <li key={id}>
                <label>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/files/${id}`} alt="" />
                  <span>
                    <input
                      type="checkbox"
                      checked={chosen.includes(id)}
                      disabled={pending}
                      onChange={() =>
                        setChosen((now) =>
                          now.includes(id)
                            ? now.filter((one) => one !== id)
                            : [...now, id],
                        )
                      }
                    />
                    {t('variation', { number: index + 1 })}
                  </span>
                </label>
              </li>
            ))}
          </ul>
        )}
        {request?.status === 'partial' && (
          <p className={styles.note}>{t('partial')}</p>
        )}
        {(gone || request?.status === 'failed') && (
          <AiProblem error={toAiError(request?.error ?? 'unknown')} />
        )}
        {piece.status === 'approved' && files.length > 0 && (
          <p className={styles.note}>{t('approved')}</p>
        )}
        {failed && !pending && (
          <p role="alert" className={styles.error}>
            {t('notAdded')}
          </p>
        )}
      </div>
      <footer className={dialogStyles.footer}>
        {working ? (
          <Button variant="secondary" onClick={onClose}>
            {t('later')}
          </Button>
        ) : (
          <>
            <Button variant="secondary" disabled={pending} onClick={onAgain}>
              {t('again')}
            </Button>
            {files.length > 0 && (
              <Button disabled={pending || chosen.length === 0} onClick={add}>
                {t('add', { count: chosen.length })}
              </Button>
            )}
          </>
        )}
      </footer>
    </>
  );
}

const toAsset = (
  { id, name, width, height }: File,
  prefix: string,
): CreateAsset => ({
  fileId: id,
  // "trazzo-ia-2.webp" is the second variation.
  name: `${prefix} ${/\d+/.exec(name)?.[0] ?? ''}`.trim(),
  format: formatOf(width && height ? { width, height } : undefined),
});
