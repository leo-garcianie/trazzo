import styles from './icon.module.css';

/** Drawn on a grid of 24. */
const ICONS = {
  chevronDown: 'm6 9 6 6 6-6',
  globe:
    'M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18M3 12h18M12 3c3 2.5 4 5.5 4 9s-1 6.5-4 9c-3-2.5-4-5.5-4-9s1-6.5 4-9z',
  google: 'M20 12h-8M20 12a8 8 0 1 1-2.5-5.8',
};

/** Only decorates: the text next to it says what it means. */
export function Icon({
  name,
  size = 15,
}: {
  name: keyof typeof ICONS;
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
      <path d={ICONS[name]} />
    </svg>
  );
}
