import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env.js';
import { MissingPayments, Payments } from './payments.js';
import { StripePayments } from './stripe.js';

/** Alone, because both processes need it. */
@Module({
  providers: [
    {
      provide: Payments,
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => {
        const secretKey = config.get('STRIPE_SECRET_KEY', { infer: true });
        const webhookSecret = config.get('STRIPE_WEBHOOK_SECRET', {
          infer: true,
        });
        const priceId = config.get('STRIPE_PRICE_ID', { infer: true });
        return secretKey && webhookSecret && priceId
          ? new StripePayments({ secretKey, webhookSecret, priceId })
          : new MissingPayments();
      },
    },
  ],
  exports: [Payments],
})
export class PaymentsModule {}
