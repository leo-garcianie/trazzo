import type { Cover as CoverData } from '@trazzo/contracts';
import { FileImage } from '@/components/file-preview/file-preview';
import { DRAWINGS } from './drawings';
import styles from './cover.module.css';

/** The cover of a project: fills its box, big on a card or small as an icon. */
export function Cover({ cover }: { cover: CoverData }) {
  if ('fileId' in cover)
    return (
      <span className={`${styles.cover} ${styles.oat}`}>
        <FileImage id={cover.fileId} />
      </span>
    );
  return (
    <span className={`${styles.cover} ${styles[cover.background]}`}>
      <svg
        viewBox="0 0 80 76"
        preserveAspectRatio="xMidYMax meet"
        className={styles.drawing}
        aria-hidden="true"
      >
        {DRAWINGS[cover.key]}
      </svg>
    </span>
  );
}
