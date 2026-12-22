import type { ReactNode } from 'react';
import styles from './chip.module.css';

export type ChipTone = 'draft' | 'review' | 'good' | 'done' | 'late';

/** The state of something, in the shape of a label. */
export function Chip({
  tone,
  children,
}: {
  tone: ChipTone;
  children: ReactNode;
}) {
  return (
    <span className={`${styles.chip} ${styles[tone]}`}>
      <svg
        viewBox="0 0 15 24"
        preserveAspectRatio="none"
        className={styles.tip}
        aria-hidden="true"
      >
        <path d="M15 .5H7.5L.5 7.5V16.5L7.5 23.5H15" />
        <circle cx="9.5" cy="12" r="2.3" />
      </svg>
      <span className={styles.text}>{children}</span>
    </span>
  );
}
