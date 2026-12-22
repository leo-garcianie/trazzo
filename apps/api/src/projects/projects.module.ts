import { Module } from '@nestjs/common';
import { PiecesController } from './pieces.controller.js';
import { PiecesService } from './pieces.service.js';
import { ProjectsController } from './projects.controller.js';
import { ProjectsService } from './projects.service.js';

@Module({
  controllers: [ProjectsController, PiecesController],
  providers: [ProjectsService, PiecesService],
})
export class ProjectsModule {}
