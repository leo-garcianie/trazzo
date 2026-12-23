import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Button } from '@/components/button/button';
import settings from '../settings.module.css';
import styles from './members.module.css';

export function InvitationLink({
  email,
  token,
}: {
  email: string;
  token: string;
}) {
  const t = useTranslations('members');
  const [copied, setCopied] = useState(false);
  const link = `${window.location.origin}/invitations/accept?token=${token}`;
  return (
    <div className={styles.link}>
      <label className={settings.field}>
        {t('linkFor', { email })}
        <input
          readOnly
          value={link}
          className={settings.input}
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
        {t('copy')}
      </Button>
      <p role="status" className={styles.fact}>
        {t(copied ? 'copied' : 'linkText')}
      </p>
    </div>
  );
}
