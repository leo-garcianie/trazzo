import { Controller, Get } from '@nestjs/common';
import type { Health } from '@trazzo/contracts';
import { Access } from '../access/access.js';

@Controller('health')
export class HealthController {
  @Get()
  @Access('public')
  check(): Health {
    return { status: 'ok' };
  }
}
