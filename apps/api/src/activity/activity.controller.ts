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
} from '@nestjs/common';
import {
  listActivitySchema,
  pageQuerySchema,
  readNotificationsSchema,
  type ActivityEntry,
  type ListActivity,
  type NotificationsPage,
  type Page,
  type PageQuery,
  type ReadNotifications,
} from '@trazzo/contracts';
import { Access, CurrentSession } from '../access/access.js';
import type { Session } from '../access/session.js';
import { ActivityService } from './activity.service.js';

@Access('session')
@Controller()
export class ActivityController {
  constructor(private readonly activity: ActivityService) {}

  @Get('workspaces/:id/activity')
  list(
    @CurrentSession() session: Session,
    @Param('id', ParseUUIDPipe) id: string,
    @Query({ schema: listActivitySchema }) query: ListActivity,
  ): Promise<Page<ActivityEntry>> {
    return this.activity.list(session, id, query);
  }

  @Get('me/notifications')
  notifications(
    @CurrentSession() session: Session,
    @Query({ schema: pageQuerySchema }) query: PageQuery,
  ): Promise<NotificationsPage> {
    return this.activity.notifications(session, query);
  }

  @Post('me/notifications/read')
  @HttpCode(HttpStatus.NO_CONTENT)
  read(
    @CurrentSession() session: Session,
    @Body({ schema: readNotificationsSchema }) read: ReadNotifications,
  ): Promise<void> {
    return this.activity.read(session, read);
  }
}
