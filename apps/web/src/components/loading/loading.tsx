import { useTranslations } from 'next-intl';

/** Each page has it in its own loading.tsx, so going to it is instant. */
export default function Loading() {
  const t = useTranslations('workspace');
  return <p role="status">{t('loading')}</p>;
}
