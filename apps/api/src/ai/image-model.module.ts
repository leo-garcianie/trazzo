import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env.js';
import { GptImage } from './gpt-image.js';
import { ImageModel, MissingImageModel } from './image-model.js';

/** Alone, because both processes need it. */
@Module({
  providers: [
    {
      provide: ImageModel,
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => {
        const key = config.get('OPENAI_API_KEY', { infer: true });
        return key ? new GptImage({ apiKey: key }) : new MissingImageModel();
      },
    },
  ],
  exports: [ImageModel],
})
export class ImageModelModule {}
