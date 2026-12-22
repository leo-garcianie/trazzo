import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Res,
} from '@nestjs/common';
import {
  askSchema,
  createImagesSchema,
  pageQuerySchema,
  rewriteSchema,
  type AiMessage,
  type Ask,
  type ChatEvent,
  type Conversation,
  type CreateImages,
  type ImageRequest,
  type Page,
  type PageQuery,
  type Rewrite,
  type Rewritten,
} from '@trazzo/contracts';
import type { Response } from 'express';
import { Access, CurrentSession } from '../access/access.js';
import { LimitTo } from '../access/limits.js';
import type { Session } from '../access/session.js';
import { IdempotencyKey } from '../idempotency/idempotency-key.js';
import { ChatService } from './chat.service.js';
import { ImagesService } from './images.service.js';
import { RewriteService } from './rewrite.service.js';

// It may think for a while before the first word. Without this, whoever is
// in the middle could close the connection.
const KEEP_ALIVE_MS = 15_000;

@Access('session')
@Controller()
export class AiController {
  constructor(
    private readonly chat: ChatService,
    private readonly rewriting: RewriteService,
    private readonly images: ImagesService,
  ) {}

  @Get('projects/:id/conversations')
  conversations(
    @CurrentSession() session: Session,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<Conversation[]> {
    return this.chat.conversations(session, id);
  }

  @Post('projects/:id/conversations')
  create(
    @CurrentSession() session: Session,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<Conversation> {
    return this.chat.create(session, id);
  }

  @Get('conversations/:id/messages')
  messages(
    @CurrentSession() session: Session,
    @Param('id', ParseUUIDPipe) id: string,
    @Query({ schema: pageQuerySchema }) query: PageQuery,
  ): Promise<Page<AiMessage>> {
    return this.chat.messages(session, id, query);
  }

  @LimitTo({ limit: 20, minutes: 1 })
  @Post('conversations/:id/messages')
  async ask(
    @CurrentSession() session: Session,
    @Param('id', ParseUUIDPipe) id: string,
    @Body({ schema: askSchema }) ask: Ask,
    @Res() response: Response,
  ): Promise<void> {
    let keepAlive: NodeJS.Timeout | undefined;
    const write = (line: string) => {
      if (!response.writableEnded && !response.destroyed) response.write(line);
    };
    const emit = (event: ChatEvent) => {
      if (!response.headersSent) {
        // Only now: until it starts, problems are answered as usual.
        response.writeHead(HttpStatus.OK, {
          'Content-Type': 'text/event-stream',
          'Cache-Control': 'no-cache, no-transform',
          'X-Accel-Buffering': 'no',
        });
        keepAlive = setInterval(() => write(':\n\n'), KEEP_ALIVE_MS);
      }
      write(`data: ${JSON.stringify(event)}\n\n`);
    };
    try {
      await this.chat.ask(session, id, ask, emit);
    } catch (error) {
      if (!response.headersSent) throw error;
      // Too late for an error code: the connection just breaks.
      response.destroy(error as Error);
      return;
    } finally {
      clearInterval(keepAlive);
    }
    response.end();
  }

  @Post('messages/:id/stop')
  @HttpCode(HttpStatus.NO_CONTENT)
  stop(
    @CurrentSession() session: Session,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.chat.stop(session, id);
  }

  @LimitTo({ limit: 20, minutes: 1 })
  @Post('pieces/:id/rewrite')
  @HttpCode(HttpStatus.OK)
  rewrite(
    @CurrentSession() session: Session,
    @Param('id', ParseUUIDPipe) id: string,
    @Body({ schema: rewriteSchema }) rewrite: Rewrite,
  ): Promise<Rewritten> {
    return this.rewriting.rewrite(session, id, rewrite);
  }

  @LimitTo({ limit: 10, minutes: 1 })
  @Post('projects/:id/images')
  @HttpCode(HttpStatus.ACCEPTED)
  createImages(
    @CurrentSession() session: Session,
    @Param('id', ParseUUIDPipe) id: string,
    @Body({ schema: createImagesSchema }) images: CreateImages,
    @IdempotencyKey() key?: string,
  ): Promise<ImageRequest> {
    return this.images.create(session, id, images, key);
  }

  @Get('ai-requests/:id')
  imageRequest(
    @CurrentSession() session: Session,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<ImageRequest> {
    return this.images.get(session, id);
  }
}
