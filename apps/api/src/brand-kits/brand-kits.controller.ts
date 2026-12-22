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
  createBrandKitSchema,
  updateBrandKitSchema,
  type BrandKit,
  type CreateBrandKit,
  type UpdateBrandKit,
} from '@trazzo/contracts';
import { Access, CurrentSession } from '../access/access.js';
import type { Session } from '../access/session.js';
import { BrandKitsService } from './brand-kits.service.js';

@Access('session')
@Controller()
export class BrandKitsController {
  constructor(private readonly kits: BrandKitsService) {}

  @Get('workspaces/:id/brand-kits')
  list(
    @CurrentSession() session: Session,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<BrandKit[]> {
    return this.kits.list(session, id);
  }

  @Post('workspaces/:id/brand-kits')
  create(
    @CurrentSession() session: Session,
    @Param('id', ParseUUIDPipe) id: string,
    @Body({ schema: createBrandKitSchema }) kit: CreateBrandKit,
  ): Promise<BrandKit> {
    return this.kits.create(session, id, kit);
  }

  @Patch('brand-kits/:id')
  update(
    @CurrentSession() session: Session,
    @Param('id', ParseUUIDPipe) id: string,
    @Body({ schema: updateBrandKitSchema }) changes: UpdateBrandKit,
  ): Promise<BrandKit> {
    return this.kits.update(session, id, changes);
  }

  @Delete('brand-kits/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  delete(
    @CurrentSession() session: Session,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.kits.delete(session, id);
  }
}
