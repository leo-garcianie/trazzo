import styles from './icon.module.css';

/** Drawn on a grid of 24. */
const ICONS = {
  back: 'M19 12H5M11 6l-6 6 6 6',
  board: 'M4 4h4v16H4zM10 4h4v11h-4zM16 4h4v7h-4z',
  check: 'm5 12.5 4.5 4.5L19 7',
  chevronDown: 'm6 9 6 6 6-6',
  chevrons: 'm8 9 4-4 4 4M8 15l4 4 4-4',
  down: 'M12 5v14M6 13l6 6 6-6',
  globe:
    'M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18M3 12h18M12 3c3 2.5 4 5.5 4 9s-1 6.5-4 9c-3-2.5-4-5.5-4-9s1-6.5 4-9z',
  leave: 'M14 4H5v16h9M10 12h11M17 8l4 4-4 4',
  list: 'M9 5h12M9 12h12M9 19h12M4 5h.01M4 12h.01M4 19h.01',
  more: 'M5 12h.01M12 12h.01M19 12h.01',
  plus: 'M12 4v16M4 12h16',
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 1 0 0-14M20.5 20.5 16 16',
  timeline: 'M4 6h9M8 12h9M12 18h8',
  up: 'M12 19V5M6 11l6-6 6 6',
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
