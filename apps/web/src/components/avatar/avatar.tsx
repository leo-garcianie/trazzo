import styles from './avatar.module.css';

/** The initials of someone. With `label` it is the only thing that names them. */
export function Avatar({
  name,
  size = 'medium',
  label,
}: {
  name: string;
  size?: 'small' | 'medium' | 'large';
  label?: string;
}) {
  return (
    <span
      className={`${styles.avatar} ${styles[size]}`}
      {...(label
        ? { role: 'img', 'aria-label': label }
        : { 'aria-hidden': true })}
    >
      {initialsOf(name)}
    </span>
  );
}

function initialsOf(name: string) {
  const words = name.trim().split(/\s+/);
  return words
    .slice(0, 2)
    .map((word) => [...word][0])
    .join('')
    .toUpperCase();
}
