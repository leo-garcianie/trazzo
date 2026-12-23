import 'server-only';
import { z } from 'zod';

/** The one of an invitation, while its person goes to Google and back. */
export const INVITATION_COOKIE = 'trazzo-invitation';
export const INVITATION_SECONDS = 600;

/** It comes from an address, and goes to another. */
export const invitationTokenSchema = z.string().regex(/^[\w-]{1,100}$/);
