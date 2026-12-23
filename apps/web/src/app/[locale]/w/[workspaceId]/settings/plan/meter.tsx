import styles from './plan.module.css';

export function Meter({
  name,
  value,
  part,
  note,
}: {
  name: string;
  value: string;
  /** What is used, from 0 to 1. Null without a limit. */
  part: number | null;
  note?: string;
}) {
  return (
    <li className={styles.meter}>
      <p className={styles.values}>
        <span className={styles.name}>{name}</span> <span>{value}</span>
      </p>
      {/* It repeats what the text says. */}
      {part !== null && (
        <span aria-hidden="true" className={styles.bar}>
          <span
            className={part >= 1 ? styles.full : styles.used}
            style={{ width: `${Math.min(part, 1) * 100}%` }}
          />
        </span>
      )}
      {note && <p className={styles.note}>{note}</p>}
    </li>
  );
}
