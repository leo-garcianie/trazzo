import { Body, Controller, Get, Patch } from '@nestjs/common';
import { updateMeSchema, type Me, type UpdateMe } from '@trazzo/contracts';
import { Access, CurrentSession } from '../access/access.js';
import type { Session } from '../access/session.js';
import { WorkspacesService } from './workspaces.service.js';

@Access('session')
@Controller('me')
export class MeController {
  constructor(private readonly workspaces: WorkspacesService) {}

  @Get()
  get(@CurrentSession() session: Session): Promise<Me> {
    return this.workspaces.getMe(session);
  }

  @Patch()
  update(
    @CurrentSession() session: Session,
    @Body({ schema: updateMeSchema }) changes: UpdateMe,
  ): Promise<Me> {
    return this.workspaces.updateMe(session, changes);
  }
}
