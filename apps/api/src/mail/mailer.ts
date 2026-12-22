import { Injectable, Logger } from '@nestjs/common';

export type InvitationMail = { email: string; token: string };

/**
 * Every email leaves through here, so the provider can change without
 * touching the rest. There is no provider yet: it only writes to the log.
 */
@Injectable()
export class Mailer {
  private readonly logger = new Logger(Mailer.name);

  sendInvitation({ token }: InvitationMail): Promise<void> {
    // The token lets someone in, so it never reaches a production log.
    const link =
      process.env.NODE_ENV === 'production'
        ? ''
        : `: /invitations/accept?token=${token}`;
    this.logger.warn(`Invitation not sent, there is no mail provider${link}`);
    return Promise.resolve();
  }
}
