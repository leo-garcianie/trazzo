import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';
import {
  createCommentSchema,
  createReviewSchema,
  createThreadSchema,
  updateCommentSchema,
  updateThreadSchema,
  type CreateComment,
  type CreateReview,
  type CreateThread,
  type Review,
  type Thread,
  type UpdateComment,
  type UpdateThread,
} from '@trazzo/contracts';
import { Access, CurrentSession } from '../access/access.js';
import type { Session } from '../access/session.js';
import { ReviewsService } from './reviews.service.js';

@Access('session')
@Controller()
export class ReviewsController {
  constructor(private readonly service: ReviewsService) {}

  @Get('pieces/:id/reviews')
  reviews(
    @CurrentSession() session: Session,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<Review[]> {
    return this.service.reviews(session, id);
  }

  @Post('pieces/:id/reviews')
  review(
    @CurrentSession() session: Session,
    @Param('id', ParseUUIDPipe) id: string,
    @Body({ schema: createReviewSchema }) review: CreateReview,
  ): Promise<Review[]> {
    return this.service.review(session, id, review);
  }

  @Get('pieces/:id/threads')
  threads(
    @CurrentSession() session: Session,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<Thread[]> {
    return this.service.threads(session, id);
  }

  @Post('pieces/:id/threads')
  comment(
    @CurrentSession() session: Session,
    @Param('id', ParseUUIDPipe) id: string,
    @Body({ schema: createThreadSchema }) thread: CreateThread,
  ): Promise<Thread> {
    return this.service.comment(session, id, thread);
  }

  @Post('threads/:id/comments')
  reply(
    @CurrentSession() session: Session,
    @Param('id', ParseUUIDPipe) id: string,
    @Body({ schema: createCommentSchema }) comment: CreateComment,
  ): Promise<Thread> {
    return this.service.reply(session, id, comment);
  }

  @Patch('threads/:id')
  resolve(
    @CurrentSession() session: Session,
    @Param('id', ParseUUIDPipe) id: string,
    @Body({ schema: updateThreadSchema }) { resolved }: UpdateThread,
  ): Promise<Thread> {
    return this.service.resolve(session, id, resolved);
  }

  @Patch('comments/:id')
  edit(
    @CurrentSession() session: Session,
    @Param('id', ParseUUIDPipe) id: string,
    @Body({ schema: updateCommentSchema }) { body }: UpdateComment,
  ): Promise<Thread> {
    return this.service.edit(session, id, body);
  }

  @Delete('comments/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  delete(
    @CurrentSession() session: Session,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.service.delete(session, id);
  }
}
