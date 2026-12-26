import type { Metadata } from 'next';
import { NextIntlClientProvider } from 'next-intl';
import { getMessages, getTranslations } from 'next-intl/server';
import { ButtonLink } from '@/components/button/button';
import { leave } from '@/server/actions';
import { getWorkspace } from '@/server/api';
import styles from '../settings.module.css';
import { DeleteAccount } from './delete-account';
import { ProfilePhoto } from './profile-photo';
import { ProfileForm } from './profile-form';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('settings');
  return { title: t('profile') };
}

export default async function ProfilePage({
  params,
}: PageProps<'/[locale]/w/[workspaceId]/settings/profile'>) {
  const { workspaceId } = await params;
  const { profile, workspace } = await getWorkspace(workspaceId);
  const t = await getTranslations('profile');
  const { profile: messages } = await getMessages();
  const timezones = Intl.supportedValuesOf('timeZone');
  if (!timezones.includes(profile.timezone)) timezones.push(profile.timezone);
  return (
    <NextIntlClientProvider messages={{ profile: messages }}>
      <div className={styles.sections}>
        <ProfilePhoto profile={profile} />
        <ProfileForm profile={profile} timezones={timezones} />
        <section className={styles.section}>
          <h2 className={styles.heading}>{t('data')}</h2>
          <p className={styles.text}>{t('dataText')}</p>
          <ButtonLink
            href="/api/v1/me/export"
            download="trazzo.json"
            prefetch={false}
            variant="secondary"
          >
            {t('download')}
          </ButtonLink>
        </section>
        {/* A demo is deleted by itself. */}
        {!workspace.demoExpiresAt && (
          <section className={styles.section}>
            <h2 className={styles.heading}>{t('delete')}</h2>
            <p className={styles.text}>{t('deleteText')}</p>
            <DeleteAccount leave={leave} />
          </section>
        )}
      </div>
    </NextIntlClientProvider>
  );
}
