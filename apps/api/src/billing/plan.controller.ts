import {
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  type RawBodyRequest,
} from '@nestjs/common';
import type { StripePage, WorkspacePlan } from '@trazzo/contracts';
import type { Request } from 'express';
import { Access, CurrentSession } from '../access/access.js';
import type { Session } from '../access/session.js';
import { PlanService } from './plan.service.js';

@Access('session')
@Controller()
export class PlanController {
  constructor(private readonly plans: PlanService) {}

  @Get('workspaces/:id/plan')
  get(
    @CurrentSession() session: Session,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<WorkspacePlan> {
    return this.plans.get(session, id);
  }

  @Post('workspaces/:id/plan/checkout')
  @HttpCode(HttpStatus.OK)
  checkout(
    @CurrentSession() session: Session,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<StripePage> {
    return this.plans.checkout(session, id);
  }

  @Post('workspaces/:id/plan/portal')
  @HttpCode(HttpStatus.OK)
  portal(
    @CurrentSession() session: Session,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<StripePage> {
    return this.plans.portal(session, id);
  }

  @Post('workspaces/:id/plan/downgrade')
  @HttpCode(HttpStatus.OK)
  downgrade(
    @CurrentSession() session: Session,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<WorkspacePlan> {
    return this.plans.setEnding(session, id, true);
  }

  @Post('workspaces/:id/plan/resume')
  @HttpCode(HttpStatus.OK)
  resume(
    @CurrentSession() session: Session,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<WorkspacePlan> {
    return this.plans.setEnding(session, id, false);
  }

  /** Anyone can call it: what counts is the signature. */
  @Access('public')
  @Post('webhooks/stripe')
  @HttpCode(HttpStatus.NO_CONTENT)
  notice(
    @Req() request: RawBodyRequest<Request>,
    @Headers('stripe-signature') signature?: string,
  ): Promise<void> {
    return this.plans.notice(request.rawBody, signature);
  }
}
