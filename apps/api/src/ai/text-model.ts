import { HttpStatus } from '@nestjs/common';
import type { Locale, RewriteTone } from '@trazzo/contracts';
import { AppError } from '../errors/app-error.js';

export type Turn = { role: 'user' | 'assistant'; text: string };

export type ChatRequest = {
  locale: Locale;
  /** The project, as data. It never holds instructions. */
  context: string;
  turns: Turn[];
  signal: AbortSignal;
};

export type ChatPart =
  | { type: 'text'; text: string }
  | {
      type: 'end';
      /** cut: it ran out of room, or someone stopped it. */
      reason: 'done' | 'cut' | 'refused' | 'failed';
      /** Pieces it proposes, not checked yet. */
      proposal?: unknown;
      costUsd: number;
      error?: unknown;
    };

export type RewriteRequest = {
  text: string;
  tone: RewriteTone;
  locale: Locale;
  voice: string;
};

/** Who writes for Trazzo IA. The rest of the app does not know who it is. */
export abstract class TextModel {
  /** False while its key is missing. */
  abstract readonly ready: boolean;
  /** Always finishes with an `end`, which says what it cost. */
  abstract chat(request: ChatRequest): AsyncIterable<ChatPart>;
  /** Null when the model did not give anything useful. */
  abstract rewrite(
    request: RewriteRequest,
  ): Promise<{ options: string[] | null; costUsd: number }>;
}

/** While there is no key, everything else works. */
export class MissingTextModel extends TextModel {
  readonly ready = false;
  chat(): never {
    throw aiUnavailable();
  }
  rewrite(): never {
    throw aiUnavailable();
  }
}

export function aiUnavailable() {
  return new AppError(
    HttpStatus.SERVICE_UNAVAILABLE,
    'ai.unavailable',
    'The key of the AI provider is missing',
  );
}
