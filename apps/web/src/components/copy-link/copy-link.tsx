import { useState } from 'react';
import { Button } from '@/components/button/button';
import styles from './copy-link.module.css';

/** A link to give to someone. */
export function CopyLink({
  label,
  link,
  texts,
}: {
  label: string;
  link: string;
  texts: { copy: string; copied: string; hint: string };
}) {
  const [copied, setCopied] = useState(false);
  return (
    <div className={styles.link}>
      <label className={styles.field}>
        {label}
        <input
          readOnly
          value={link}
          className={styles.input}
          onFocus={(event) => event.target.select()}
        />
      </label>
      <Button
        onClick={() =>
          // If the browser says no, the link is there to copy it by hand.
          navigator.clipboard.writeText(link).then(
            () => setCopied(true),
            () => setCopied(false),
          )
        }
      >
        {texts.copy}
      </Button>
      <p role="status" className={styles.hint}>
        {copied ? texts.copied : texts.hint}
      </p>
    </div>
  );
}
