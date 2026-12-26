import styles from './settings.module.css';

/** How it went, said to everyone. */
export function FormStatus({
  error,
  done,
}: {
  error: string | null;
  done: string | null;
}) {
  return (
    <>
      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}
      <p role="status" className={styles.done} hidden={!done}>
        {done}
      </p>
    </>
  );
}
