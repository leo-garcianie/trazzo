import { Controller, Get, Param, ParseUUIDPipe, Query } from '@nestjs/common';
import {
  pageQuerySchema,
  type CreditEntry,
  type Page,
  type PageQuery,
  type Usage,
} from '@trazzo/contracts';
import { Access, CurrentSession } from '../access/access.js';
import type { Session } from '../access/session.js';
import { UsageService } from './usage.service.js';

@Access('session')
@Controller('workspaces/:id/usage')
export class UsageController {
  constructor(private readonly usage: UsageService) {}

  @Get()
  get(
    @CurrentSession() session: Session,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<Usage> {
    return this.usage.get(session, id);
  }

  @Get('entries')
  entries(
    @CurrentSession() session: Session,
    @Param('id', ParseUUIDPipe) id: string,
    @Query({ schema: pageQuerySchema }) query: PageQuery,
  ): Promise<Page<CreditEntry>> {
    return this.usage.entries(session, id, query);
  }
}
