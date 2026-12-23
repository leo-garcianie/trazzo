import { useTranslations } from 'next-intl';
import { Button } from '@/components/button/button';
import type { Item } from './queue';
import type { Task } from './uploads';
import styles from './uploads.module.css';

/** What each problem is called in the messages. The rest are "failed". */
const PROBLEMS = {
  'file.too_large': 'tooLarge',
  'file.unsupported': 'unsupported',
  'file.empty': 'empty',
  'file.rejected': 'rejected',
  'workspace.storage_full': 'full',
  'files.unavailable': 'unavailable',
  'piece.delivered': 'delivered',
} as const;
/** Trying again would end the same way. */
const FINAL = ['file.too_large', 'file.unsupported', 'file.empty'];

/** A file on its way. */
export function UploadItem({
  item: { task, progress, error },
  onRetry,
  onRemove,
}: {
  item: Item<Task>;
  onRetry: () => void;
  onRemove: () => void;
}) {
  const t = useTranslations('uploads');
  const { name } = task.file;
  return (
    <li className={styles.item}>
      <span className={styles.name}>{name}</span>
      {error === null ? (
        <progress
          value={progress}
          aria-label={t('progress', { name })}
          className={styles.progress}
        />
      ) : (
        <>
          <p role="alert" className={styles.error}>
            {t(
              `problems.${
                error in PROBLEMS
                  ? PROBLEMS[error as keyof typeof PROBLEMS]
                  : 'failed'
              }`,
            )}
          </p>
          <div className={styles.actions}>
            {!FINAL.includes(error) && (
              <Button
                variant="secondary"
                aria-label={t('retryName', { name })}
                onClick={onRetry}
              >
                {t('retry')}
              </Button>
            )}
            <Button
              variant="secondary"
              aria-label={t('dismissName', { name })}
              onClick={onRemove}
            >
              {t('dismiss')}
            </Button>
          </div>
        </>
      )}
    </li>
  );
}
