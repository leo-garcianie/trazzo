import {
  HttpStatus,
  StandardSchemaValidationPipe,
  type INestApplication,
} from '@nestjs/common';
import { AppError } from './errors/app-error.js';

// Shared by main.ts and the e2e tests, so both run the same app.
export function configureApp(app: INestApplication) {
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
