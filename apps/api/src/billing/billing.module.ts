import { Module } from '@nestjs/common';
import { PaymentsModule } from './payments.module.js';
import { PlanController } from './plan.controller.js';
import { PlanService } from './plan.service.js';
import { UsageController } from './usage.controller.js';
import { UsageService } from './usage.service.js';

@Module({
  imports: [PaymentsModule],
  controllers: [UsageController, PlanController],
  providers: [UsageService, PlanService],
})
export class BillingModule {}
