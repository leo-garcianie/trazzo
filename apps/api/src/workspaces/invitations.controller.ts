import {
  Body,
  Controller,
  Delete,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import {
  acceptInvitationSchema,
  type AcceptedInvitation,
  type AcceptInvitation,
  type SentInvitation,
} from '@trazzo/contracts';
import { Access, CurrentSession } from '../access/access.js';
import type { Session } from '../access/session.js';
import { InvitationsService } from './invitations.service.js';

@Access('session')
@Controller('invitations')
export class InvitationsController {
  constructor(private readonly invitations: InvitationsService) {}

  @Post('accept')
  @HttpCode(HttpStatus.OK)
  accept(
    @CurrentSession() session: Session,
    @Body({ schema: acceptInvitationSchema }) { token }: AcceptInvitation,
  ): Promise<AcceptedInvitation> {
    return this.invitations.accept(session, token);
  }

  @Post(':id/resend')
  @HttpCode(HttpStatus.OK)
  resend(
    @CurrentSession() session: Session,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<SentInvitation> {
    return this.invitations.resend(session, id);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  revoke(
    @CurrentSession() session: Session,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.invitations.revoke(session, id);
  }
}
