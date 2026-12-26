import { Module } from '@nestjs/common';
import { DemoContent } from './content.js';
import { DemoController } from './demo.controller.js';
import { DemoService } from './demo.service.js';
import { PORTFOLIO } from './portfolio-content.js';
import { findImage } from './portfolio-images.js';

@Module({
  controllers: [DemoController],
  providers: [
    DemoService,
    {
      provide: DemoContent,
      useValue: { content: PORTFOLIO, image: findImage } satisfies DemoContent,
    },
  ],
})
export class DemoModule {}
