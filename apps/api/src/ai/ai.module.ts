import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env.js';
import { AiController } from './ai.controller.js';
import { ChatService } from './chat.service.js';
import { Claude } from './claude.js';
import { RewriteService } from './rewrite.service.js';
import { MissingTextModel, TextModel } from './text-model.js';

@Module({
  controllers: [AiController],
  providers: [
    ChatService,
    RewriteService,
    {
      provide: TextModel,
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => {
        const key = config.get('ANTHROPIC_API_KEY', { infer: true });
        return key ? new Claude({ apiKey: key }) : new MissingTextModel();
      },
    },
  ],
})
export class AiModule {}
