import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { startDemoSchema, type Demo, type StartDemo } from '@trazzo/contracts';
import { Access, CurrentSession } from '../access/access.js';
import { LimitByAddress } from '../access/limits.js';
import type { Session } from '../access/session.js';
import { DemoService } from './demo.service.js';

@Access('session')
@Controller('demo')
export class DemoController {
  constructor(private readonly demo: DemoService) {}

  // Each visit is a new session, so only the address tells who repeats. It is
  // wide because behind some hosts all the visitors share the one of the web.
  @LimitByAddress({ limit: 100, minutes: 60 })
  @Post()
  @HttpCode(HttpStatus.OK)
  start(
    @CurrentSession() session: Session,
    @Body({ schema: startDemoSchema }) options: StartDemo,
  ): Promise<Demo> {
    return this.demo.start(session, options);
  }
}
