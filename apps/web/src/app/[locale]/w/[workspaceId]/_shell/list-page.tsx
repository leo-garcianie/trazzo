import type { ReactNode } from 'react';
import styles from './list-page.module.css';

/** The title of a page of the whole workspace, and what goes under it. */
export function ListPage({
  title,
  intro,
  children,
}: {
  title: string;
  intro?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className={styles.page}>
      <header>
        <h1 className={styles.title}>{title}</h1>
        {intro && <p className={styles.intro}>{intro}</p>}
      </header>
      {children}
    </div>
  );
}

/** When there is nothing, it says what will be here. */
export const Empty = ({ children }: { children: ReactNode }) => (
  <p className={styles.empty}>{children}</p>
);
