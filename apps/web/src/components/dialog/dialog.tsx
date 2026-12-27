import { useEffect, useId, type ReactNode, type RefObject } from 'react';
import styles from './dialog.module.css';

/** A window over the page, open for as long as it is there. */
export function Dialog({
  ref,
  title,
  describedBy,
  onClose,
  wide,
  children,
}: {
  /** To close it: that gives the focus back, and then calls `onClose`. */
  ref: RefObject<HTMLDialogElement | null>;
  title: string;
  describedBy?: string;
  onClose: () => void;
  wide?: boolean;
  children: ReactNode;
}) {
  const id = useId();
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    // Next keeps the last pages, hidden. One left open there would block the
    // page that is seen.
    return () => dialog.close();
  }, [ref]);
  return (
    <dialog
      ref={ref}
      aria-labelledby={id}
      aria-describedby={describedBy}
      onClose={() => {
        // In development, React opens it twice.
        if (!ref.current?.open) onClose();
      }}
      className={wide ? `${styles.dialog} ${styles.large}` : styles.dialog}
    >
      <h2 id={id} className={styles.title}>
        {title}
      </h2>
      {children}
    </dialog>
  );
}
