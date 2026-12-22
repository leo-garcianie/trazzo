import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_FILTER } from '@nestjs/core';
import { WorkspacesModule } from './workspaces/workspaces.module.js';
import { AccessModule } from './access/access.module.js';
import { AssetsModule } from './assets/assets.module.js';
import { envSchema } from './config/env.js';
import { AiModule } from './ai/ai.module.js';
import { BillingModule } from './billing/billing.module.js';
import { BrandKitsModule } from './brand-kits/brand-kits.module.js';
import { DatabaseModule } from './database/database.module.js';
import { DemoModule } from './demo/demo.module.js';
import { DocumentsModule } from './documents/documents.module.js';
import { ErrorFilter } from './errors/error.filter.js';
import { HealthController } from './health/health.controller.js';
import { ActivityModule } from './activity/activity.module.js';
import { OverviewModule } from './overview/overview.module.js';
import { SharingModule } from './sharing/sharing.module.js';
import { ReviewsModule } from './reviews/reviews.module.js';
import { ProjectsModule } from './projects/projects.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validationSchema: envSchema }),
    DatabaseModule,
    AccessModule,
    WorkspacesModule,
    ProjectsModule,
    DocumentsModule,
    AssetsModule,
    ReviewsModule,
    SharingModule,
    ActivityModule,
    OverviewModule,
    BrandKitsModule,
    BillingModule,
    AiModule,
    DemoModule,
  ],
  controllers: [HealthController],
  providers: [{ provide: APP_FILTER, useClass: ErrorFilter }],
})
export class AppModule {}
