import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  // Going back to a page seen a moment ago shows it at once, without asking
  // for it again. After a change, KeepFresh asks.
  experimental: { staleTimes: { dynamic: 180 } },
};

export default createNextIntlPlugin('./src/i18n/request.ts')(nextConfig);
