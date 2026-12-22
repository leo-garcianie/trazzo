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
  changeRoleSchema,
  inviteSchema,
  workspaceNameSchema,
  type ChangeRole,
  type Invite,
  type Members,
  type SentInvitation,
  type Workspace,
  type WorkspaceName,
} from '@trazzo/contracts';
import { Access, CurrentSession } from '../access/access.js';
import type { Session } from '../access/session.js';
import { IdempotencyKey } from '../idempotency/idempotency-key.js';
import { InvitationsService } from './invitations.service.js';
import { WorkspacesService } from './workspaces.service.js';

@Access('session')
@Controller('workspaces')
export class WorkspacesController {
  constructor(
    private readonly workspaces: WorkspacesService,
    private readonly invitations: InvitationsService,
  ) {}

  @Post()
  create(
    @CurrentSession() session: Session,
    @Body({ schema: workspaceNameSchema }) { name }: WorkspaceName,
    @IdempotencyKey() key?: string,
  ): Promise<Workspace> {
    return this.workspaces.create(session, name, key);
  }

  @Patch(':id')
  rename(
    @CurrentSession() session: Session,
    @Param('id', ParseUUIDPipe) id: string,
    @Body({ schema: workspaceNameSchema }) { name }: WorkspaceName,
  ): Promise<Workspace> {
    return this.workspaces.rename(session, id, name);
  }

  @Get(':id/members')
  listMembers(
    @CurrentSession() session: Session,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<Members> {
    return this.workspaces.listMembers(session, id);
  }

  @Patch(':id/members/:profileId')
  @HttpCode(HttpStatus.NO_CONTENT)
  changeRole(
    @CurrentSession() session: Session,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('profileId', ParseUUIDPipe) profileId: string,
    @Body({ schema: changeRoleSchema }) { role }: ChangeRole,
  ): Promise<void> {
    return this.workspaces.changeRole(session, id, profileId, role);
  }

  @Delete(':id/members/:profileId')
  @HttpCode(HttpStatus.NO_CONTENT)
  removeMember(
    @CurrentSession() session: Session,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('profileId', ParseUUIDPipe) profileId: string,
  ): Promise<void> {
    return this.workspaces.removeMember(session, id, profileId);
  }

  @Post(':id/invitations')
  invite(
    @CurrentSession() session: Session,
    @Param('id', ParseUUIDPipe) id: string,
    @Body({ schema: inviteSchema }) invite: Invite,
  ): Promise<SentInvitation> {
    return this.invitations.invite(session, id, invite);
  }
}
