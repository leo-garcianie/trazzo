import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module.js';
import type { Env } from './config/env.js';
import { configureApp } from './configure-app.js';

/** Everything else works without them. */
const OPTIONAL_KEYS = {
  SUPABASE_SECRET_KEY: 'files',
  ANTHROPIC_API_KEY: 'Trazzo IA',
  OPENAI_API_KEY: 'the images of Trazzo IA',
  STRIPE_SECRET_KEY: 'payments',
} as const;

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    // The notices of Stripe are signed over the exact body.
    rawBody: true,
  });
  configureApp(app);
  app.enableShutdownHooks();
  const config = app.get<ConfigService<Env, true>>(ConfigService);
  for (const [key, use] of Object.entries(OPTIONAL_KEYS))
    if (!config.get(key as keyof typeof OPTIONAL_KEYS, { infer: true }))
      Logger.warn(`${key} is missing: ${use} will not work`, 'Config');
  await app.listen(config.get('PORT', { infer: true }));
}
await bootstrap();
