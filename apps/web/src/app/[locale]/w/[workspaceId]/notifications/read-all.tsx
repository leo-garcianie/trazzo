'use client';

import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { send } from '@/browser/api';
import { Button } from '@/components/button/button';

export function ReadAll() {
  const t = useTranslations('notifications');
  const router = useRouter();
  const [failed, setFailed] = useState(false);
  const [pending, start] = useTransition();
  const readAll = () =>
    start(async () => {
      const error = await send('POST', '/me/notifications/read', {});
      setFailed(error !== null);
      if (!error) router.refresh();
    });
  return (
    <div>
      <Button variant="secondary" disabled={pending} onClick={readAll}>
        {t('readAll')}
      </Button>
      {failed && !pending && <p role="alert">{t('failed')}</p>}
    </div>
  );
}
