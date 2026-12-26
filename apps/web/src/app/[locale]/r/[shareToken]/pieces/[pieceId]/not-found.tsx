import { useTranslations } from 'next-intl';
import { Notice } from '@/components/notice/notice';

/** The team took it back to work on it, or the link stopped working. */
export default function ClientPieceNotFound() {
  const t = useTranslations('client');
  return <Notice title={t('notReadyTitle')} text={t('notReadyText')} />;
}
