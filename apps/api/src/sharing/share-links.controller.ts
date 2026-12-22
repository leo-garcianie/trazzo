import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Put,
} from '@nestjs/common';
import {
  saveShareLinkSchema,
  type SaveShareLink,
  type ShareLink,
} from '@trazzo/contracts';
import { Access, CurrentSession } from '../access/access.js';
import type { Session } from '../access/session.js';
import { ShareLinksService } from './share-links.service.js';

@Access('session')
@Controller('projects/:id/share-link')
export class ShareLinksController {
  constructor(private readonly links: ShareLinksService) {}

  @Get()
  get(
    @CurrentSession() session: Session,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<ShareLink> {
    return this.links.get(session, id);
  }

  @Put()
  save(
    @CurrentSession() session: Session,
    @Param('id', ParseUUIDPipe) id: string,
    @Body({ schema: saveShareLinkSchema }) link: SaveShareLink,
  ): Promise<ShareLink> {
    return this.links.save(session, id, link);
  }

  @Delete()
  @HttpCode(HttpStatus.NO_CONTENT)
  revoke(
    @CurrentSession() session: Session,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.links.revoke(session, id);
  }
}
