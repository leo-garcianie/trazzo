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
  clientIdentitySchema,
  createReviewSchema,
  createSharedCommentSchema,
  createSharedThreadSchema,
  type ClientIdentity,
  type CreateReview,
  type CreateSharedComment,
  type CreateSharedThread,
  type FileUrl,
  type SharedPieceDetail,
  type SharedProject,
} from '@trazzo/contracts';
import type { Response } from 'express';
import { Access, CurrentShare } from '../access/access.js';
import { LimitTo } from '../access/limits.js';
import { clientCookie, ShareTokens, type Share } from '../access/share.js';
import { SharedService } from './shared.service.js';

const THREE_MONTHS = 90 * 24 * 60 * 60 * 1000;

/** For clients, who have a link instead of an account. */
@Access('share')
@Controller('shared')
export class SharedController {
  constructor(
    private readonly shared: SharedService,
    private readonly tokens: ShareTokens,
  ) {}

  @LimitTo({ limit: 60, minutes: 1 })
  @Get('project')
  project(@CurrentShare() share: Share): Promise<SharedProject> {
    return this.shared.project(share);
  }

  @Get('pieces/:id')
  piece(
    @CurrentShare() share: Share,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<SharedPieceDetail> {
    return this.shared.piece(share, id);
  }

  @Get('files/:id/url')
  fileUrl(
    @CurrentShare() share: Share,
    @Param('id', ParseUUIDPipe) id: string,
    @Query('download') download?: string,
  ): Promise<FileUrl> {
    return this.shared.fileUrl(share, id, download === 'true');
  }

  @Post('identity')
  @HttpCode(HttpStatus.NO_CONTENT)
  async identify(
    @CurrentShare() share: Share,
    @Body({ schema: clientIdentitySchema }) identity: ClientIdentity,
    @Res({ passthrough: true }) res: Response,
  ): Promise<void> {
    const { linkId } = share;
    const clientId = await this.shared.identify(share, identity);
    res.cookie(clientCookie(linkId), this.tokens.client(linkId, clientId), {
      httpOnly: true,
      secure: true,
      sameSite: 'strict',
      path: '/api/v1/shared',
      maxAge: THREE_MONTHS,
    });
  }

  @Post('pieces/:id/threads')
  comment(
    @CurrentShare() share: Share,
    @Param('id', ParseUUIDPipe) id: string,
    @Body({ schema: createSharedThreadSchema }) thread: CreateSharedThread,
  ): Promise<SharedPieceDetail> {
    return this.shared.comment(share, id, thread);
  }

  @Post('threads/:id/comments')
  reply(
    @CurrentShare() share: Share,
    @Param('id', ParseUUIDPipe) id: string,
    @Body({ schema: createSharedCommentSchema }) { body }: CreateSharedComment,
  ): Promise<SharedPieceDetail> {
    return this.shared.reply(share, id, body);
  }

  @Post('pieces/:id/reviews')
  review(
    @CurrentShare() share: Share,
    @Param('id', ParseUUIDPipe) id: string,
    @Body({ schema: createReviewSchema }) review: CreateReview,
  ): Promise<SharedPieceDetail | null> {
    return this.shared.review(share, id, review);
  }
}
