import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import styles from './loading.module.css';

/**
 * The shape of a page while it loads. Each page has one in its own
 * loading.tsx, so going to it is instant. A screen reader only hears a text.
 */
export function Loading({ children }: { children: ReactNode }) {
  const t = useTranslations('workspace');
  return (
    <div className={styles.loading}>
      <p role="status" className="visually-hidden">
        {t('loading')}
      </p>
      <div aria-hidden="true" className={styles.page}>
        {children}
      </div>
    </div>
  );
}

/** Where something will be. Sizes are in rem; without width, all there is. */
export function Bone({
  width,
  height = 1,
  round,
}: {
  width?: number;
  height?: number;
  round?: boolean;
}) {
  return (
    <span
      className={`${styles.bone} ${round ? styles.round : ''}`}
      style={{ width: width && `${width}rem`, height: `${height}rem` }}
    />
  );
}

/** The same thing, several times. */
export const Repeat = ({
  times,
  children,
}: {
  times: number;
  children: ReactNode;
}) =>
  Array.from({ length: times }, (_, index) => (
    <div key={index} className={styles.item}>
      {children}
    </div>
  ));
