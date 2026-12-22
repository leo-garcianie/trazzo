import type { Locale } from '@trazzo/contracts';
import type messages from '../../messages/es.json';

// A text that does not exist is a type error.
declare module 'next-intl' {
  interface AppConfig {
    Locale: Locale;
    Messages: typeof messages;
  }
}
