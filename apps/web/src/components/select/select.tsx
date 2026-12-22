import type { ComponentProps } from 'react';
import { Icon } from '@/components/icon/icon';
import styles from './select.module.css';

/** The one of the browser, which also works well in phones. */
export function Select(props: Omit<ComponentProps<'select'>, 'className'>) {
  return (
    <span className={styles.wrapper}>
      <select className={styles.select} {...props} />
      <Icon name="chevronDown" size={13} />
    </span>
  );
}
