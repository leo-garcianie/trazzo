import type { Metadata } from 'next';
import { NextIntlClientProvider } from 'next-intl';
import { getLocale, getMessages, getTranslations } from 'next-intl/server';
import { Hanken_Grotesk } from 'next/font/google';
import { routing } from '@/i18n/routing';
import '@/styles/tokens.css';
import '@/styles/base.css';

const hanken = Hanken_Grotesk({
  variable: '--font-hanken',
  subsets: ['latin'],
});

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('app');
  const title = t('title');
  return {
    title: { default: title, template: `%s | ${title}` },
    description: t('description'),
  };
}

export default async function RootLayout({
  children,
}: LayoutProps<'/[locale]'>) {
  const { error, login } = await getMessages();
  return (
    <html lang={await getLocale()} className={hanken.variable}>
      <body>
        {/* The browser only gets the texts it uses there. */}
        <NextIntlClientProvider messages={{ error, login }}>
          {children}
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
