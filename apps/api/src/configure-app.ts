import { HttpStatus, StandardSchemaValidationPipe } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppError } from './errors/app-error.js';

// Shared by main.ts and the e2e tests, so both run the same app.
export function configureApp(app: NestExpressApplication) {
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
