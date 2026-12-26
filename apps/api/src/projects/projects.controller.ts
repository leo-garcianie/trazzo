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
  Query,
} from '@nestjs/common';
import {
  createPiecesSchema,
  createProjectSchema,
  listProjectsSchema,
  updateProjectSchema,
  type CreatePieces,
  type CreateProject,
  type DeletedPiece,
  type ListProjects,
  type Piece,
  type Project,
  type UpdateProject,
} from '@trazzo/contracts';
import { Access, CurrentSession } from '../access/access.js';
import type { Session } from '../access/session.js';
import { IdempotencyKey } from '../idempotency/idempotency-key.js';
import { PiecesService } from './pieces.service.js';
import { ProjectsService } from './projects.service.js';

@Access('session')
@Controller()
export class ProjectsController {
  constructor(
    private readonly projects: ProjectsService,
    private readonly pieces: PiecesService,
  ) {}

  @Get('workspaces/:id/projects')
  list(
    @CurrentSession() session: Session,
    @Param('id', ParseUUIDPipe) id: string,
    @Query({ schema: listProjectsSchema }) { state }: ListProjects,
  ): Promise<Project[]> {
    return this.projects.list(session, id, state);
  }

  @Post('workspaces/:id/projects')
  create(
    @CurrentSession() session: Session,
    @Param('id', ParseUUIDPipe) id: string,
    @Body({ schema: createProjectSchema }) project: CreateProject,
    @IdempotencyKey() key?: string,
  ): Promise<Project> {
    return this.projects.create(session, id, project, key);
  }

  @Get('projects/:id')
  get(
    @CurrentSession() session: Session,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<Project> {
    return this.projects.get(session, id);
  }

  @Patch('projects/:id')
  update(
    @CurrentSession() session: Session,
    @Param('id', ParseUUIDPipe) id: string,
    @Body({ schema: updateProjectSchema }) changes: UpdateProject,
  ): Promise<Project> {
    return this.projects.update(session, id, changes);
  }

  @Post('projects/:id/archive')
  @HttpCode(HttpStatus.OK)
  archive(
    @CurrentSession() session: Session,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<Project> {
    return this.projects.archive(session, id);
  }

  @Post('projects/:id/restore')
  @HttpCode(HttpStatus.OK)
  restore(
    @CurrentSession() session: Session,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<Project> {
    return this.projects.restore(session, id);
  }

  @Delete('projects/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  delete(
    @CurrentSession() session: Session,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.projects.delete(session, id);
  }

  @Get('projects/:id/pieces')
  listPieces(
    @CurrentSession() session: Session,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<Piece[]> {
    return this.pieces.list(session, id);
  }

  @Get('projects/:id/deleted-pieces')
  listDeletedPieces(
    @CurrentSession() session: Session,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<DeletedPiece[]> {
    return this.pieces.listDeleted(session, id);
  }

  @Post('projects/:id/pieces')
  createPieces(
    @CurrentSession() session: Session,
    @Param('id', ParseUUIDPipe) id: string,
    @Body({ schema: createPiecesSchema }) pieces: CreatePieces,
    @IdempotencyKey() key?: string,
  ): Promise<Piece[]> {
    return this.pieces.create(session, id, pieces, key);
  }
}
