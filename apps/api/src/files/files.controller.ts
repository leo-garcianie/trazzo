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
  completeFileSchema,
  createFileSchema,
  listFileUrlsSchema,
  type CompleteFile,
  type CreateFile,
  type File,
  type FileUrl,
  type FileUrls,
  type ListFileUrls,
  type Upload,
} from '@trazzo/contracts';
import { Access, CurrentSession } from '../access/access.js';
import type { Session } from '../access/session.js';
import { FilesService } from './files.service.js';

@Access('session')
@Controller()
export class FilesController {
  constructor(private readonly files: FilesService) {}

  @Post('workspaces/:id/files')
  create(
    @CurrentSession() session: Session,
    @Param('id', ParseUUIDPipe) id: string,
    @Body({ schema: createFileSchema }) file: CreateFile,
  ): Promise<Upload> {
    return this.files.create(session, id, file);
  }

  @Post('files/:id/complete')
  @HttpCode(HttpStatus.OK)
  complete(
    @CurrentSession() session: Session,
    @Param('id', ParseUUIDPipe) id: string,
    @Body({ schema: completeFileSchema }) size: CompleteFile,
  ): Promise<File> {
    return this.files.complete(session, id, size);
  }

  /** A page with many images asks for all of them together. */
  @Get('files/urls')
  urls(
    @CurrentSession() session: Session,
    @Query({ schema: listFileUrlsSchema }) { ids }: ListFileUrls,
  ): Promise<FileUrls> {
    return this.files.urls(session, ids);
  }

  @Get('files/:id/url')
  url(
    @CurrentSession() session: Session,
    @Param('id', ParseUUIDPipe) id: string,
    @Query('download') download?: string,
  ): Promise<FileUrl> {
    return this.files.url(session, id, download === 'true');
  }
}
