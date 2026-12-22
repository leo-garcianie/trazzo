import type { ReactNode } from 'react';
import styles from './section-icon.module.css';

/** Drawn in ink with a stain of color, on a grid of 24. */
const ICONS = {
  home: (
    <>
      <path d="M4 11 12 4l8 7v9H4z" className={styles.cream} />
      <path d="M10 20v-6h4v6" className={styles.clay} />
    </>
  ),
  copy: (
    <>
      <path d="M5 3h9l4 4v14H5z" className={styles.cream} />
      <path d="M8.5 9h3M8.5 13h6M8.5 17h6" />
    </>
  ),
  brief: (
    <>
      <path d="M5 3h9l4 4v14H5z" className={styles.cream} />
      <path d="M8.5 8H12M8.5 12h3" />
      <path d="m11 18 .7-3L18 8.7l2.3 2.3L14 17.3z" className={styles.clay} />
    </>
  ),
  creative: (
    <>
      <rect
        x="3"
        y="4"
        width="18"
        height="16"
        rx="2"
        className={styles.cream}
      />
      <circle cx="16" cy="9" r="2" className={styles.dot} />
      <path d="m3.5 18 6-7 4 4 2-2 5 5v2h-17z" className={styles.sage} />
    </>
  ),
  files: (
    <>
      <path
        d="M3 6a1 1 0 0 1 1-1h5l2 3h9a1 1 0 0 1 1 1v10H3z"
        className={styles.cream}
      />
      <path d="M3 12h18v7H3z" className={styles.sage} />
    </>
  ),
} satisfies Record<string, ReactNode>;

export type SectionIconName = keyof typeof ICONS;

/** Only decorates: the text next to it says what it means. */
export function SectionIcon({
  name,
  size = 17,
}: {
  name: SectionIconName;
  size?: number;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      className={styles.icon}
      aria-hidden="true"
    >
      {ICONS[name]}
    </svg>
  );
}
