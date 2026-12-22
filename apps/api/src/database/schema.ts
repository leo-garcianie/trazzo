import type { Locale, MemberRole } from '@trazzo/contracts';
import type { Generated } from 'kysely';

// Only the tables and columns the code uses. Each module adds its own; the
// e2e tests run the real migrations, so a wrong name fails there.
export interface Database {
  'app.profiles': {
    id: string;
    full_name: string;
    job_title: string | null;
    locale: Generated<Locale>;
    timezone: Generated<string>;
    deleted_at: Date | null;
  };
  'app.workspaces': {
    id: Generated<string>;
    name: string;
    currency: Generated<string>;
    created_at: Generated<Date>;
  };
  'app.memberships': {
    workspace_id: string;
    profile_id: string;
    role: MemberRole;
  };
}
