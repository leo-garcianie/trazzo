import { NextIntlClientProvider } from 'next-intl';
import { getMessages } from 'next-intl/server';
import { Suspense } from 'react';
import { ClientReview } from './client-review';

type Props = LayoutProps<'/[locale]/r/[shareToken]/pieces/[pieceId]'>;

/** So whoever gives their name to comment does not give it again to approve. */
export default async function ClientPieceLayout({ children, params }: Props) {
  const { client, comments, review, asset } = await getMessages();
  return (
    <NextIntlClientProvider messages={{ client, comments, review, asset }}>
      <Suspense>
        <Review params={params}>{children}</Review>
      </Suspense>
    </NextIntlClientProvider>
  );
}

async function Review({
  children,
  params,
}: Pick<Props, 'children' | 'params'>) {
  const { shareToken } = await params;
  return <ClientReview shareToken={shareToken}>{children}</ClientReview>;
}
