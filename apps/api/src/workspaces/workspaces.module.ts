import { Module } from '@nestjs/common';
import { WorkspacesService } from './workspaces.service.js';
import { MeController } from './me.controller.js';

@Module({
  controllers: [MeController],
  providers: [WorkspacesService],
})
export class WorkspacesModule {}
