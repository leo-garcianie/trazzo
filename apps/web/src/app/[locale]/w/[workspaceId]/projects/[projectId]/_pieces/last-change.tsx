import { useTranslations } from 'next-intl';
import type { Outcome } from './use-changes';
import styles from './last-change.module.css';

const ERRORS = [
  'piece.empty',
  'piece.invalid_move',
  'piece.client_approval_required',
  'piece.revision_conflict',
] as const;

/** Says how the last change went. */
export function LastChange({ outcome }: { outcome?: Outcome }) {
  const t = useTranslations();
  if (!outcome) return <p role="status" className={styles.status} />;
  const { piece, status, error } = outcome;
  const { title } = piece;
  const values = { title, status: status ? t(`piece.status.${status}`) : '' };
  if (error) {
    const known = ERRORS.find((code) => code === error);
    const key = known ? (known.slice('piece.'.length) as 'empty') : 'failed';
    return (
      <p role="alert" className={styles.error}>
        {t(`board.errors.${key}`, values)}
      </p>
    );
  }
  return (
    <p role="status" className={styles.status}>
      {status ? t('board.moved', values) : t('board.dated', { title })}
    </p>
  );
}
