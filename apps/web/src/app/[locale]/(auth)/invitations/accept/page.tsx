import type { Metadata } from 'next';
import { NextIntlClientProvider } from 'next-intl';
import { getMessages, getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { invitationTokenSchema } from '@/server/invitation';
import { enter } from '@/server/actions';
import { getMe } from '@/server/api';
import { readToken } from '@/server/session';
import { LoginOptions } from '../../login/login-options';
import styles from '../../login/page.module.css';
import { AcceptInvitation } from './accept-invitation';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('invitation');
  return { title: t('title') };
}

type Props = PageProps<'/[locale]/invitations/accept'>;

export default async function InvitationPage({ searchParams }: Props) {
  const t = await getTranslations('invitation');
  return (
    <>
      <h1 className={styles.title}>{t('title')}</h1>
      <Suspense>
        <Options searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Options({ searchParams }: Pick<Props, 'searchParams'>) {
  const token = invitationTokenSchema.safeParse((await searchParams).token);
  if (!token.success) notFound();
  const t = await getTranslations('invitation');
  const me = (await readToken()) ? await getMe() : null;
  // Whoever tries the demo has no email to be invited to.
  const isDemo = me?.workspaces.some(({ demoExpiresAt }) => demoExpiresAt);
  if (!me || isDemo) {
    return (
      <>
        <p className={styles.intro}>{t('enter')}</p>
        <LoginOptions enter={enter} invitation={token.data} />
      </>
    );
  }
  const { invitation } = await getMessages();
  return (
    <>
      <p className={styles.intro}>
        {t('accept', { name: me.profile.fullName })}
      </p>
      <NextIntlClientProvider messages={{ invitation }}>
        <AcceptInvitation token={token.data} />
      </NextIntlClientProvider>
      <LoginOptions enter={enter} invitation={token.data} hasSession />
    </>
  );
}
