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
  Query,
} from '@nestjs/common';
import {
  createAssetSchema,
  createAssetVersionSchema,
  listCreativesSchema,
  type Asset,
  type CreateAsset,
  type CreateAssetVersion,
  type Creative,
  type ListCreatives,
  type Page,
} from '@trazzo/contracts';
import { Access, CurrentSession } from '../access/access.js';
import type { Session } from '../access/session.js';
import { AssetsService } from './assets.service.js';

@Access('session')
@Controller()
export class AssetsController {
  constructor(private readonly assets: AssetsService) {}

  @Get('workspaces/:id/assets')
  creatives(
    @CurrentSession() session: Session,
    @Param('id', ParseUUIDPipe) id: string,
    @Query({ schema: listCreativesSchema }) query: ListCreatives,
  ): Promise<Page<Creative>> {
    return this.assets.creatives(session, id, query);
  }

  @Get('pieces/:id/assets')
  list(
    @CurrentSession() session: Session,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<Asset[]> {
    return this.assets.list(session, id);
  }

  @Post('pieces/:id/assets')
  create(
    @CurrentSession() session: Session,
    @Param('id', ParseUUIDPipe) id: string,
    @Body({ schema: createAssetSchema }) asset: CreateAsset,
  ): Promise<Asset> {
    return this.assets.create(session, id, asset);
  }

  @Post('assets/:id/versions')
  addVersion(
    @CurrentSession() session: Session,
    @Param('id', ParseUUIDPipe) id: string,
    @Body({ schema: createAssetVersionSchema }) { fileId }: CreateAssetVersion,
  ): Promise<Asset> {
    return this.assets.addVersion(session, id, fileId);
  }

  @Delete('assets/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  delete(
    @CurrentSession() session: Session,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.assets.delete(session, id);
  }
}
