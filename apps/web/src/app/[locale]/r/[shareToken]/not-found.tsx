import { useTranslations } from 'next-intl';
import { Notice } from '@/components/notice/notice';

/** Wrong, expired and revoked links look the same. */
export default function ShareNotFound() {
  const t = useTranslations('client');
  return <Notice title={t('goneTitle')} text={t('goneText')} />;
}
