import styles from './logo.module.css';

export function Logo() {
  return (
    <span className={styles.logo}>
      <svg viewBox="0 0 30 30" className={styles.mark} aria-hidden="true">
        <rect width="30" height="30" rx="6" className={styles.tile} />
        <g transform="translate(3.26 3.26) scale(.2348)">
          <path
            d="M8 62C20 30 34 28 36 48S30 78 44 76S60 34 74 32S84 50 92 44"
            className={styles.stroke}
          />
          <circle cx="82" cy="74" r="9" className={styles.dot} />
        </g>
      </svg>
      Trazzo
    </span>
  );
}
