import type { ComponentProps } from 'react';
import Link from 'next/link';
import styles from './button.module.css';

type Look = {
  variant?: 'primary' | 'secondary';
  size?: 'medium' | 'large';
  /** Takes all the width there is. */
  wide?: boolean;
};

export function Button({
  variant,
  size,
  wide,
  type = 'button',
  ...props
}: Look & Omit<ComponentProps<'button'>, 'className'>) {
  return (
    <button
      type={type}
      className={classes({ variant, size, wide })}
      {...props}
    />
  );
}

/** Looks like a button, but goes to another page. */
export function ButtonLink({
  variant,
  size,
  wide,
  ...props
}: Look & Omit<ComponentProps<typeof Link>, 'className'>) {
  return <Link className={classes({ variant, size, wide })} {...props} />;
}

function classes({ variant = 'primary', size = 'medium', wide }: Look) {
  return [styles.button, styles[variant], styles[size], wide && styles.wide]
    .filter(Boolean)
    .join(' ');
}
