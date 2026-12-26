import { HttpStatus, Injectable } from '@nestjs/common';
import type { Demo, StartDemo } from '@trazzo/contracts';
import { sql } from 'kysely';
import type { Session } from '../access/session.js';
import { ShareTokens } from '../access/share.js';
import { DatabaseService } from '../database/database.service.js';
import type { Tx } from '../database/schema.js';
import { AppError } from '../errors/app-error.js';
import { DEMO, findImage } from './content.js';
import { fillWorkspace } from './fill-workspace.js';

@Injectable()
export class DemoService {
  constructor(
    private readonly database: DatabaseService,
    private readonly tokens: ShareTokens,
  ) {}

  /** The copy of this visitor. Coming back opens the same one. */
  async start(session: Session, { locale }: StartDemo): Promise<Demo> {
    const { profileId, anonymous } = session;
    if (!anonymous) {
      throw new AppError(
        HttpStatus.FORBIDDEN,
        'demo.only_visitors',
        'The demo is for people without an account',
      );
    }
    const { shareLinkId, expiresAt, ...demo } = await this.database.actAs(
      { role: 'app_service' },
      async (tx) => {
        // Two clicks at once make one copy.
        await sql`select pg_advisory_xact_lock(hashtextextended(${`demo:${profileId}`}, 0))`.execute(
          tx,
        );
        return (
          (await findDemo(tx, profileId)) ??
          (await fillWorkspace(tx, {
            ownerId: profileId,
            locale,
            content: DEMO,
            image: (name) => findImage(name, locale),
            expires: true,
          }))
        );
      },
    );
    return {
      ...demo,
      clientToken: this.tokens.link(shareLinkId),
      expiresAt: expiresAt!.toISOString(),
    };
  }
}

/** Null too if they broke it: deleting its project or its link. */
async function findDemo(tx: Tx, profileId: string) {
  const demo = await tx
    .selectFrom('app.workspaces as w')
    .innerJoin('app.projects as p', 'p.workspace_id', 'w.id')
    .innerJoin('app.share_links as l', 'l.project_id', 'p.id')
    .where('w.created_by', '=', profileId)
    .where('w.demo_expires_at', '>', sql<Date>`now()`)
    .where('p.deleted_at', 'is', null)
    .where('l.revoked_at', 'is', null)
    .orderBy('l.created_at')
    .select([
      'w.id as workspaceId',
      'p.id as projectId',
      'l.id as shareLinkId',
      'w.demo_expires_at',
    ])
    .executeTakeFirst();
  if (!demo) return null;
  const { demo_expires_at, ...rest } = demo;
  return { ...rest, expiresAt: demo_expires_at! };
}
