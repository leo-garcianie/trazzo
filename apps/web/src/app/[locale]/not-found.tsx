import { useTranslations } from 'next-intl';
import { ButtonLink } from '@/components/button/button';
import { Notice } from '@/components/notice/notice';

export default function NotFound() {
  const t = useTranslations('notFound');
  return (
    <Notice title={t('title')} text={t('text')}>
      <ButtonLink href="/">{t('back')}</ButtonLink>
    </Notice>
  );
}
