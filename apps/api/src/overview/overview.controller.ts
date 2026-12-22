import { Controller, Get, Param, ParseUUIDPipe, Query } from '@nestjs/common';
import {
  searchQuerySchema,
  type Home,
  type SearchQuery,
  type SearchResults,
} from '@trazzo/contracts';
import { Access, CurrentSession } from '../access/access.js';
import type { Session } from '../access/session.js';
import { OverviewService } from './overview.service.js';

@Access('session')
@Controller('workspaces/:id')
export class OverviewController {
  constructor(private readonly overview: OverviewService) {}

  @Get('home')
  home(
    @CurrentSession() session: Session,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<Home> {
    return this.overview.home(session, id);
  }

  @Get('search')
  search(
    @CurrentSession() session: Session,
    @Param('id', ParseUUIDPipe) id: string,
    @Query({ schema: searchQuerySchema }) { q }: SearchQuery,
  ): Promise<SearchResults> {
    return this.overview.search(session, id, q);
  }
}
