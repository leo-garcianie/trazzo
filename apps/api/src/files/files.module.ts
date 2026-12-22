import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env.js';
import {
  FileStorage,
  MissingStorage,
  SupabaseStorage,
} from './file-storage.js';
import { FilesController } from './files.controller.js';
import { FilesService } from './files.service.js';

/** Alone, for the worker: it has no routes. */
@Global()
@Module({
  providers: [
    {
      provide: FileStorage,
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => {
        const key = config.get('SUPABASE_SECRET_KEY', { infer: true });
        const url = config.get('SUPABASE_URL', { infer: true });
        return key ? new SupabaseStorage(url, key) : new MissingStorage();
      },
    },
  ],
  exports: [FileStorage],
})
export class StorageModule {}

@Module({
  imports: [StorageModule],
  controllers: [FilesController],
  providers: [FilesService],
  exports: [FilesService],
})
export class FilesModule {}
