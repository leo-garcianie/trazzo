import { Module } from '@nestjs/common';
import { Mailer } from '../mail/mailer.js';
import { AccountService } from './account.service.js';
import { InvitationsController } from './invitations.controller.js';
import { InvitationsService } from './invitations.service.js';
import { MeController } from './me.controller.js';
import { PhotosController } from './photos.controller.js';
import { PhotosService } from './photos.service.js';
import { WorkspacesController } from './workspaces.controller.js';
import { WorkspacesService } from './workspaces.service.js';

@Module({
  controllers: [
    MeController,
    PhotosController,
    WorkspacesController,
    InvitationsController,
  ],
  providers: [
    AccountService,
    PhotosService,
    WorkspacesService,
    InvitationsService,
    Mailer,
  ],
})
export class WorkspacesModule {}
