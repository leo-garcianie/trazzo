import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
} from '@nestjs/common';
import {
  saveDocumentSchema,
  type Brief,
  type Document,
  type DocumentVersion,
  type DocumentVersionDetail,
  type SaveDocument,
} from '@trazzo/contracts';
import { Access, CurrentSession } from '../access/access.js';
import type { Session } from '../access/session.js';
import { DocumentsService } from './documents.service.js';

@Access('session')
@Controller()
export class DocumentsController {
  constructor(private readonly documents: DocumentsService) {}

  @Get('workspaces/:id/briefs')
  briefs(
    @CurrentSession() session: Session,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<Brief[]> {
    return this.documents.briefs(session, id);
  }

  @Get('pieces/:id/document')
  get(
    @CurrentSession() session: Session,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<Document> {
    return this.documents.get(session, id);
  }

  @Put('pieces/:id/document')
  save(
    @CurrentSession() session: Session,
    @Param('id', ParseUUIDPipe) id: string,
    @Body({ schema: saveDocumentSchema }) document: SaveDocument,
  ): Promise<Document> {
    return this.documents.save(session, id, document);
  }

  @Post('pieces/:id/document/lock')
  @HttpCode(HttpStatus.OK)
  lock(
    @CurrentSession() session: Session,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<Document> {
    return this.documents.lock(session, id);
  }

  @Delete('pieces/:id/document/lock')
  @HttpCode(HttpStatus.NO_CONTENT)
  unlock(
    @CurrentSession() session: Session,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.documents.unlock(session, id);
  }

  @Get('pieces/:id/document/versions')
  versions(
    @CurrentSession() session: Session,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<DocumentVersion[]> {
    return this.documents.versions(session, id);
  }

  @Get('document-versions/:id')
  version(
    @CurrentSession() session: Session,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<DocumentVersionDetail> {
    return this.documents.version(session, id);
  }

  @Post('document-versions/:id/restore')
  @HttpCode(HttpStatus.OK)
  restore(
    @CurrentSession() session: Session,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<Document> {
    return this.documents.restore(session, id);
  }
}
