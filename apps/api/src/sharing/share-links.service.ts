import { Injectable } from '@nestjs/common';
import type { SaveShareLink, ShareLink } from '@trazzo/contracts';
import { sql } from 'kysely';
import type { Session } from '../access/session.js';
import { ShareTokens } from '../access/share.js';
import { recordActivity } from '../activity/record.js';
import { DatabaseService } from '../database/database.service.js';
import type { Tx } from '../database/schema.js';
import {
  editableProject,
  readableProject,
} from '../projects/project-access.js';
import { notFound } from '../workspaces/roles.js';

/** The link of each project, from the side of the team. */
@Injectable()
export class ShareLinksService {
  constructor(
    private readonly database: DatabaseService,
    private readonly tokens: ShareTokens,
  ) {}

  get(session: Session, projectId: string): Promise<ShareLink> {
    return this.database.read(session, async (tx) => {
      await readableProject(tx, projectId, session.profileId, 'editor');
      return this.read(tx, projectId);
    });
  }

  save(
    session: Session,
    projectId: string,
    { locale, expiresAt }: SaveShareLink,
  ): Promise<ShareLink> {
    const { profileId } = session;
    return this.as(session, async (tx) => {
      const { workspaceId } = await editableProject(tx, projectId, profileId);
      const created = await tx
        .insertInto('app.share_links')
        .columns(['project_id', 'created_by', 'locale'])
        // It opens in the language of the project unless told otherwise.
        .expression((eb) =>
          eb
            .selectFrom('app.projects')
            .where('id', '=', projectId)
            .select([
              'id',
              sql<string>`${profileId}::uuid`.as('created_by'),
              'content_locale',
            ]),
        )
        .onConflict((conflict) =>
          conflict
            .column('project_id')
            .where('revoked_at', 'is', null)
            .doNothing(),
        )
        .returning('id')
        .executeTakeFirst();
      if (locale !== undefined || expiresAt !== undefined) {
        await tx
          .updateTable('app.share_links')
          .set({ locale, expires_at: expiresAt })
          .where('project_id', '=', projectId)
          .where('revoked_at', 'is', null)
          .execute();
      }
      if (created) {
        const where = { workspaceId, profileId, projectId };
        await recordActivity(tx, where, 'share_link.created', {});
      }
      return this.read(tx, projectId);
    });
  }

  async revoke(session: Session, projectId: string): Promise<void> {
    const { profileId } = session;
    await this.as(session, async (tx) => {
      const { workspaceId } = await readableProject(
        tx,
        projectId,
        profileId,
        'editor',
      );
      const revoked = await tx
        .updateTable('app.share_links')
        .set({ revoked_at: sql<Date>`now()` })
        .where('project_id', '=', projectId)
        .where('revoked_at', 'is', null)
        .returning('id')
        .executeTakeFirst();
      if (!revoked) return;
      const where = { workspaceId, profileId, projectId };
      await recordActivity(tx, where, 'share_link.revoked', {});
    });
  }

  private async read(tx: Tx, projectId: string): Promise<ShareLink> {
    const link = await tx
      .selectFrom('app.share_links')
      .where('project_id', '=', projectId)
      .where('revoked_at', 'is', null)
      .select(['id', 'locale', 'expires_at', 'created_at'])
      .executeTakeFirst();
    if (!link) throw notFound('Link');
    return {
      token: this.tokens.link(link.id),
      locale: link.locale,
      expiresAt: link.expires_at?.toISOString() ?? null,
      createdAt: link.created_at.toISOString(),
    };
  }

  private as<T>({ profileId }: Session, run: (tx: Tx) => Promise<T>) {
    return this.database.actAs({ role: 'app_member', profileId }, run);
  }
}
