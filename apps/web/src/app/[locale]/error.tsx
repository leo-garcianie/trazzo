'use client';

import { useTranslations } from 'next-intl';
import { Button } from '@/components/button/button';
import { Notice } from '@/components/notice/notice';

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const t = useTranslations('error');
  return (
    <Notice
      title={t('title')}
      text={t('text')}
      // The same number is in the log of the server.
      detail={error.digest && t('code', { code: error.digest })}
    >
      <Button onClick={reset}>{t('retry')}</Button>
    </Notice>
  );
}
