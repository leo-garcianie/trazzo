import { useTranslations } from 'next-intl';

export default function Loading() {
  const t = useTranslations('workspace');
  return <p role="status">{t('loading')}</p>;
}
