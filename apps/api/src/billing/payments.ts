import { HttpStatus } from '@nestjs/common';
import { AppError } from '../errors/app-error.js';

/** A subscription as it is right now. */
export type PaidPlan = {
  id: string;
  customerId: string;
  /** Null when it is not from this app. */
  workspaceId: string | null;
  // waiting: the first payment has not gone through yet.
  status: 'waiting' | 'active' | 'past_due' | 'ended';
  /** Whether the current month is paid. */
  paid: boolean;
  ending: boolean;
  seats: number;
  startsOn: string;
  endsOn: string;
};

export type Checkout = {
  workspaceId: string;
  seats: number;
  customerId: string | null;
  email?: string;
  successUrl: string;
  cancelUrl: string;
};

/** Who charges. The rest of the app does not know who it is. */
export abstract class Payments {
  /** False while its keys are missing. */
  abstract readonly ready: boolean;
  /** Pages to send the person to. */
  abstract checkout(checkout: Checkout): Promise<string>;
  abstract portal(customerId: string, returnUrl: string): Promise<string>;
  abstract find(id: string): Promise<PaidPlan>;
  abstract setEnding(id: string, ending: boolean): Promise<void>;
  abstract setSeats(id: string, seats: number): Promise<void>;
  /** Right now, not at the end of the month. Twice is fine. */
  abstract cancel(id: string): Promise<void>;
  /** Null if the signature is wrong. */
  abstract readNotice(
    body: Buffer,
    signature: string,
  ): { id: string; type: string; subscriptionId: string | null } | null;
}

/** While there are no keys, everything else works. */
export class MissingPayments extends Payments {
  readonly ready = false;
  checkout(): never {
    throw paymentsUnavailable();
  }
  portal(): never {
    throw paymentsUnavailable();
  }
  find(): never {
    throw paymentsUnavailable();
  }
  setEnding(): never {
    throw paymentsUnavailable();
  }
  setSeats(): never {
    throw paymentsUnavailable();
  }
  cancel(): never {
    throw paymentsUnavailable();
  }
  readNotice(): never {
    throw paymentsUnavailable();
  }
}

function paymentsUnavailable() {
  return new AppError(
    HttpStatus.SERVICE_UNAVAILABLE,
    'billing.unavailable',
    'Payments are not set up',
  );
}
