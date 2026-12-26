import styles from './icon.module.css';

/** Drawn on a grid of 24. */
const ICONS = {
  back: 'M19 12H5M11 6l-6 6 6 6',
  activity: 'M3 12h4l3-8 4 16 3-8h4',
  bell: 'M6 16v-5a6 6 0 0 1 12 0v5l2 2H4zM10 21h4',
  bold: 'M7 5h6a3.5 3.5 0 0 1 0 7H7zM7 12h7a3.5 3.5 0 0 1 0 7H7z',
  board: 'M4 4h4v16H4zM10 4h4v11h-4zM16 4h4v7h-4z',
  check: 'm5 12.5 4.5 4.5L19 7',
  chevronDown: 'm6 9 6 6 6-6',
  chevrons: 'm8 9 4-4 4 4M8 15l4 4 4-4',
  down: 'M12 5v14M6 13l6 6 6-6',
  globe:
    'M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18M3 12h18M12 3c3 2.5 4 5.5 4 9s-1 6.5-4 9c-3-2.5-4-5.5-4-9s1-6.5 4-9z',
  image: 'M4 5h16v14H4zM4 16l5-5 4 4 2-2 5 5M15.500 9h.01',
  italic: 'M10 5h8M6 19h8M14 5l-4 14',
  leave: 'M14 4H5v16h9M10 12h11M17 8l4 4-4 4',
  link: 'M10 14a4 4 0 0 0 6 .4l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-6-.4l-3 3a4 4 0 0 0 5.7 5.7l1-1',
  list: 'M9 5h12M9 12h12M9 19h12M4 5h.01M4 12h.01M4 19h.01',
  more: 'M5 12h.01M12 12h.01M19 12h.01',
  numbers: 'M10 6h11M10 12h11M10 18h11M4 5l1.5-1v5M4 15h2.500l-2.500 4h2.500',
  plus: 'M12 4v16M4 12h16',
  quote: 'M5 5v14M10 7h10M10 12h10M10 17h6',
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 1 0 0-14M20.5 20.5 16 16',
  settings: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4',
  table: 'M4 5h16v14H4zM4 10h16M10 5v14',
  tasks: 'M4 5h5v5H4zM13 7h8M4 16l2 2 3.5-4M13 17h8',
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
