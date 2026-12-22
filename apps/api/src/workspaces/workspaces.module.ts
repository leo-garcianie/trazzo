import { Module } from '@nestjs/common';
import { Mailer } from '../mail/mailer.js';
import { AccountService } from './account.service.js';
import { InvitationsController } from './invitations.controller.js';
import { InvitationsService } from './invitations.service.js';
import { MeController } from './me.controller.js';
import { WorkspacesController } from './workspaces.controller.js';
import { WorkspacesService } from './workspaces.service.js';

@Module({
  controllers: [MeController, WorkspacesController, InvitationsController],
  providers: [AccountService, WorkspacesService, InvitationsService, Mailer],
})
export class WorkspacesModule {}
