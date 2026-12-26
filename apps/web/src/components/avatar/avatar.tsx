'use client';

import { Suspense } from 'react';
import { usePhoto } from '@/people/photos';
import styles from './avatar.module.css';

/**
 * The photo of someone, or their initials. With `label` it is the only thing
 * that names them.
 */
export function Avatar({
  id,
  name,
  size = 'medium',
  label,
}: {
  /** Who it is. Without it, only their initials. */
  id?: string;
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
      {id && (
        <Suspense>
          <Photo id={id} />
        </Suspense>
      )}
    </span>
  );
}

function Photo({ id }: { id: string }) {
  const address = usePhoto(id);
  if (!address) return null;
  // As a background, one that does not arrive leaves the initials in sight.
  const backgroundImage = `url(${JSON.stringify(address)})`;
  return <span className={styles.photo} style={{ backgroundImage }} />;
}

function initialsOf(name: string) {
  const words = name.trim().split(/\s+/);
  return words
    .slice(0, 2)
    .map((word) => [...word][0])
    .join('')
    .toUpperCase();
}
