import { Controller, Get } from '@nestjs/common';
import type { Me } from '@trazzo/contracts';
import { Access, CurrentSession } from '../access/access.js';
import type { Session } from '../access/session.js';
import { WorkspacesService } from './workspaces.service.js';

@Controller('me')
export class MeController {
  constructor(private readonly workspaces: WorkspacesService) {}

  @Get()
  @Access('session')
  get(@CurrentSession() session: Session): Promise<Me> {
    return this.workspaces.getMe(session);
  }
}
