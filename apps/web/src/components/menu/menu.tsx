import { Icon } from '@/components/icon/icon';
import styles from './menu.module.css';

/** A button with three dots and its options. The browser opens it. */
export function Menu({
  id,
  label,
  options,
}: {
  /** The one of the button, to give it the focus back. */
  id: string;
  label: string;
  options: { text: string; run: () => void }[];
}) {
  const menu = `${id}-menu`;
  return (
    <>
      <button
        type="button"
        id={id}
        popoverTarget={menu}
        aria-label={label}
        className={styles.button}
      >
        <Icon name="more" size={16} />
      </button>
      <div id={menu} popover="auto" className={styles.menu}>
        {options.map(({ text, run }) => (
          <button
            key={text}
            type="button"
            popoverTarget={menu}
            popoverTargetAction="hide"
            onClick={run}
            className={styles.option}
          >
            {text}
          </button>
        ))}
      </div>
    </>
  );
}
