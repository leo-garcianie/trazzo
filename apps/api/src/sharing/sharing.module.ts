import { Module } from '@nestjs/common';
import { FilesModule } from '../files/files.module.js';
import { ShareLinksController } from './share-links.controller.js';
import { ShareLinksService } from './share-links.service.js';
import { SharedController } from './shared.controller.js';
import { SharedService } from './shared.service.js';

@Module({
  imports: [FilesModule],
  controllers: [ShareLinksController, SharedController],
  providers: [ShareLinksService, SharedService],
})
export class SharingModule {}
