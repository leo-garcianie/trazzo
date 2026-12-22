import { CHAT_MAX_TOKENS } from './claude.js';

/** What Trazzo charges, in credits. */
export const REWRITE_CREDITS = 1;
/** An answer takes what it cost, never more than this. */
export const CHAT_MAX_CREDITS = 10;
const USD_PER_CHAT_CREDIT = 0.003;

export function chatCredits(costUsd: number) {
  const credits = Math.ceil(costUsd / USD_PER_CHAT_CREDIT);
  return Math.min(Math.max(credits, 1), CHAT_MAX_CREDITS);
}

/** What to set aside from the daily budget before asking, at the most. */
export const REWRITE_MAX_USD = 0.005;
export function chatMaxUsd(letters: number) {
  const inputTokens = letters / 2.5;
  return (inputTokens * 2.5 + CHAT_MAX_TOKENS * 10) / 1e6;
}

/** One image: what it usually costs, and what to set aside to be safe. */
export const IMAGE_USD = 0.05;
export const IMAGE_MAX_USD = 0.1;
