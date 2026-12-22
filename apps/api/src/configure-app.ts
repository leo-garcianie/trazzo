import { HttpStatus, StandardSchemaValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { NestExpressApplication } from '@nestjs/platform-express';
import type { Env } from './config/env.js';
import { AppError } from './errors/app-error.js';

// Shared by main.ts and the e2e tests, so both run the same app.
export function configureApp(app: NestExpressApplication) {
  // Without this, everyone would seem to come from the same address.
  const config = app.get<ConfigService<Env, true>>(ConfigService);
  app.set('trust proxy', config.get('PROXY_HOPS', { infer: true }));
  // Room for a long brief. Files never go through here.
  app.useBodyParser('json', { limit: '1mb' });
  app.setGlobalPrefix('api/v1');
  app.useGlobalPipes(
    new StandardSchemaValidationPipe({
      exceptionFactory: (issues) =>
        new AppError(
          HttpStatus.BAD_REQUEST,
          'request.invalid',
          'The request data is not valid',
          {
            issues: issues.map(({ message, path = [] }) => ({
              message,
              path: path.map((part) =>
                typeof part === 'object' ? part.key : part,
              ),
            })),
          },
        ),
    }),
  );
}
