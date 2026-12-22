import { Injectable } from '@nestjs/common';

export type InvitationMail = { email: string; token: string };

/**
 * Every email leaves through here. They are off: Trazzo has no domain to send
 * from, so the owner copies the link and shares it.
 */
@Injectable()
export class Mailer {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  sendInvitation(_mail: InvitationMail): Promise<void> {
    return Promise.resolve();
  }
}
