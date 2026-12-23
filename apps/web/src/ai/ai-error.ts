import { z } from 'zod';

/** What can go wrong with Trazzo IA that has something to say about it. */
const CODES = {
  'credits.not_enough': 'noCredits',
  'ai.daily_limit': 'dailyLimit',
  'ai.unavailable': 'unavailable',
  'ai.busy': 'busy',
  'ai.refused': 'refused',
  'request.rate_limited': 'tooFast',
} as const;

const creditsSchema = z.object({
  needed: z.int(),
  left: z.int(),
  renewsOn: z.iso.date(),
});

export type AiError = {
  text: (typeof CODES)[keyof typeof CODES] | 'failed';
  /** Only when they are not enough. */
  credits: z.infer<typeof creditsSchema> | null;
};

export const toAiError = (code: string, details?: unknown): AiError => ({
  text: CODES[code as keyof typeof CODES] ?? 'failed',
  credits: creditsSchema.safeParse(details).data ?? null,
});

/** It cannot answer today, whatever they ask: they see an example. */
export const needsExample = ({ text }: AiError) =>
  text === 'dailyLimit' || text === 'unavailable';
