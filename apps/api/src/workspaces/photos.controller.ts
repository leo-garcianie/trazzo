import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Put,
} from '@nestjs/common';
import {
  savePhotoSchema,
  type FileUrl,
  type Me,
  type SavePhoto,
} from '@trazzo/contracts';
import { Access, CurrentSession } from '../access/access.js';
import type { Session } from '../access/session.js';
import { PhotosService } from './photos.service.js';

@Access('session')
@Controller()
export class PhotosController {
  constructor(private readonly photos: PhotosService) {}

  @Put('me/photo')
  save(
    @CurrentSession() session: Session,
    @Body({ schema: savePhotoSchema }) { image }: SavePhoto,
  ): Promise<Me> {
    return this.photos.save(session, image);
  }

  @Delete('me/photo')
  remove(@CurrentSession() session: Session): Promise<Me> {
    return this.photos.remove(session);
  }

  @Get('people/:id/photo')
  url(
    @CurrentSession() session: Session,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<FileUrl> {
    return this.photos.url(session, id);
  }
}
