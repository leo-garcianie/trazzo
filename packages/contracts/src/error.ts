import { z } from 'zod';

// Every failed request answers with this shape. The web translates `code`;
// `message` is only for developers.
export const errorSchema = z.strictObject({
  code: z.string(),
  message: z.string(),
  requestId: z.uuid(),
  details: z.record(z.string(), z.unknown()),
});

export type ErrorResponse = z.infer<typeof errorSchema>;
