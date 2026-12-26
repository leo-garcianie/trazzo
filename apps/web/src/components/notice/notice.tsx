import type { ReactNode } from 'react';
import styles from './notice.module.css';

/** A whole page that only says something, and what to do next. */
export function Notice({
  title,
  text,
  detail,
  children,
}: {
  title: string;
  text: string;
  detail?: string;
  children?: ReactNode;
}) {
  return (
    <main className={styles.notice}>
      <h1 className={styles.title}>{title}</h1>
      <p>{text}</p>
      {detail && <p className={styles.detail}>{detail}</p>}
      {children && <div className={styles.actions}>{children}</div>}
    </main>
  );
}
