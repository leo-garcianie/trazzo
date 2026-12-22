import type { Illustration as IllustrationData } from '@trazzo/contracts';
import { DRAWINGS } from './drawings';
import styles from './cover.module.css';

/** One of the 24 drawings. Fills its box. */
export function Illustration({
  illustration: { key, background },
}: {
  illustration: IllustrationData;
}) {
  return (
    <span className={`${styles.cover} ${styles[background]}`}>
      <svg
        viewBox="0 0 80 76"
        preserveAspectRatio="xMidYMax meet"
        className={styles.drawing}
        aria-hidden="true"
      >
        {DRAWINGS[key]}
      </svg>
    </span>
  );
}
