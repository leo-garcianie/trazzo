import Anthropic, { type ClientOptions } from '@anthropic-ai/sdk';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import { pieceKindSchema } from '@trazzo/contracts';
import { z } from 'zod';
import { chatPrompt, rewritePrompt } from './prompts.js';
import {
  TextModel,
  type ChatPart,
  type ChatRequest,
  type RewriteRequest,
} from './text-model.js';

const CHAT_MODEL = 'claude-sonnet-5-6';
const REWRITE_MODEL = 'claude-haiku-5-5';
/** Its thinking counts here too. */
export const CHAT_MAX_TOKENS = 16_000;

// Dollars per million tokens. See docs/architecture.md.
const CHAT_PRICE = { input: 2, cacheWrite: 2.5, cacheRead: 0.1, output: 10 };
const REWRITE_PRICE = {
  input: 0.1,
  cacheWrite: 0.125,
  cacheRead: 0.01,
  output: 0.5,
};

const PROPOSE_PIECES: Anthropic.Beta.BetaTool = {
  name: 'propose_pieces',
  description:
    'Shows the person a list of pieces they can add to the board as drafts. Nothing is created until they accept it.',
  input_schema: {
    type: 'object',
    properties: {
      message: {
        type: 'string',
        description: 'One or two sentences that introduce the list.',
      },
      pieces: {
        type: 'array',
        description: 'Between 1 and 20 pieces, in the order to make them.',
        items: {
          type: 'object',
          properties: {
            kind: {
              type: 'string',
              enum: pieceKindSchema.options,
              description:
                'copy: a text. brief: instructions for others. creative: images or video. files: deliverables of any other type.',
            },
            title: { type: 'string', description: 'Up to 80 characters.' },
            summary: {
              type: 'string',
              description: 'What it has to include, in one or two sentences.',
            },
          },
          required: ['kind', 'title', 'summary'],
        },
      },
    },
    required: ['message', 'pieces'],
  },
};

const proposalSchema = z.object({ message: z.string(), pieces: z.unknown() });
const versionsSchema = z.object({ versions: z.array(z.string()) });

export class Claude extends TextModel {
  readonly ready = true;
  private readonly client;

  constructor(options: ClientOptions) {
    super();
    this.client = new Anthropic(options);
  }

  async *chat(request: ChatRequest): AsyncGenerator<ChatPart> {
    const { locale, context, turns, signal } = request;
    let written = '';
    const stream = this.client.beta.messages.stream(
      {
        model: CHAT_MODEL,
        max_tokens: CHAT_MAX_TOKENS,
        output_config: { effort: 'medium' },
        // If a safety filter stops it by mistake, another model tries.
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
        system: chatPrompt(locale),
        tools: [PROPOSE_PIECES],
        // The conversation repeats in every question: the second time it
        // costs a small part.
        cache_control: { type: 'ephemeral' },
        messages: [
          {
            role: 'user',
            content: [
              {
                type: 'text',
                text: context,
                cache_control: { type: 'ephemeral' },
              },
            ],
          },
          ...turns.map(({ role, text }) => ({ role, content: text })),
        ],
      },
      { signal },
    );
    try {
      for await (const event of stream) {
        if (
          event.type === 'content_block_delta' &&
          event.delta.type === 'text_delta'
        ) {
          written += event.delta.text;
          yield { type: 'text', text: event.delta.text };
        }
      }
      const message = await stream.finalMessage();
      const costUsd = price(message.usage, CHAT_PRICE);
      if (message.stop_reason === 'refusal') {
        yield { type: 'end', reason: 'refused', costUsd };
        return;
      }
      if (message.stop_reason === 'tool_use') {
        const call = message.content.find((block) => block.type === 'tool_use');
        const { data } = proposalSchema.safeParse(call?.input);
        if (data && !written) yield { type: 'text', text: data.message };
        yield { type: 'end', reason: 'done', proposal: data?.pieces, costUsd };
        return;
      }
      const done = message.stop_reason === 'end_turn';
      yield { type: 'end', reason: done ? 'done' : 'cut', costUsd };
    } catch (error) {
      // The final count never arrived: about three letters per token.
      const usage = stream.currentMessage?.usage;
      const costUsd = usage
        ? price(usage, CHAT_PRICE) +
          (written.length / 3 / 1e6) * CHAT_PRICE.output
        : 0;
      yield signal.aborted
        ? { type: 'end', reason: 'cut', costUsd }
        : { type: 'end', reason: 'failed', costUsd, error };
    }
  }

  async rewrite({ text, tone, locale, voice }: RewriteRequest) {
    const message = await this.client.messages.create({
      model: REWRITE_MODEL,
      max_tokens: 8000,
      output_config: {
        effort: 'low',
        format: zodOutputFormat(versionsSchema),
      },
      system: rewritePrompt(locale, tone),
      messages: [
        { role: 'user', content: JSON.stringify({ fragment: text, voice }) },
      ],
    });
    const costUsd = price(message.usage, REWRITE_PRICE);
    if (message.stop_reason !== 'end_turn') return { options: null, costUsd };
    const answer = message.content.find((block) => block.type === 'text');
    const { versions } = versionsSchema.parse(JSON.parse(answer?.text ?? ''));
    const options = versions.map((option) => option.trim()).filter(Boolean);
    return { options: options.length > 0 ? options : null, costUsd };
  }
}

function price(
  usage: {
    input_tokens: number;
    output_tokens: number;
    cache_creation_input_tokens: number | null;
    cache_read_input_tokens: number | null;
  },
  perMillion: typeof CHAT_PRICE,
) {
  return (
    (usage.input_tokens * perMillion.input +
      (usage.cache_creation_input_tokens ?? 0) * perMillion.cacheWrite +
      (usage.cache_read_input_tokens ?? 0) * perMillion.cacheRead +
      usage.output_tokens * perMillion.output) /
    1e6
  );
}
