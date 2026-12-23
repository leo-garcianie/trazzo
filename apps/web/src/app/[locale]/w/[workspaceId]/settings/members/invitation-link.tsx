import { useTranslations } from 'next-intl';
import { CopyLink } from '@/components/copy-link/copy-link';

export function InvitationLink({
  email,
  token,
}: {
  email: string;
  token: string;
}) {
  const t = useTranslations('members');
  return (
    <CopyLink
      label={t('linkFor', { email })}
      link={`${window.location.origin}/invitations/accept?token=${token}`}
      texts={{ copy: t('copy'), copied: t('copied'), hint: t('linkText') }}
    />
  );
}
