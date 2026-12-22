import { HttpStatus, Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Rewrite, Rewritten } from '@trazzo/contracts';
import type { Session } from '../access/session.js';
import type { Env } from '../config/env.js';
import { DatabaseService } from '../database/database.service.js';
import { AppError } from '../errors/app-error.js';
import { readablePiece } from '../projects/piece-access.js';
import { requireActive } from '../projects/project-access.js';
import { closeRequest, openRequest } from './ledger.js';
import { REWRITE_CREDITS, REWRITE_MAX_USD } from './prices.js';
import { aiUnavailable, TextModel } from './text-model.js';

@Injectable()
export class RewriteService {
  private readonly logger = new Logger(RewriteService.name);
  private readonly dailyBudget: number;

  constructor(
    private readonly database: DatabaseService,
    private readonly model: TextModel,
    @Inject(ConfigService) config: ConfigService<Env, true>,
  ) {
    this.dailyBudget = config.get('AI_DAILY_BUDGET_USD', { infer: true });
  }

  /** Only proposes: the text of the piece stays as it is. */
  async rewrite(
    { profileId }: Session,
    pieceId: string,
    { text, tone, locale }: Rewrite,
  ): Promise<Rewritten> {
    if (!this.model.ready) throw aiUnavailable();
    const { project, brand } = await this.database.actAs(
      { role: 'app_member', profileId },
      async (tx) => {
        const { project } = await readablePiece(
          tx,
          pieceId,
          profileId,
          'editor',
        );
        requireActive(project);
        const brand = await tx
          .selectFrom('app.projects as p')
          .leftJoin('app.brand_kits as k', 'k.id', 'p.brand_kit_id')
          .where('p.id', '=', project.id)
          .select(['p.content_locale as locale', 'k.voice'])
          .executeTakeFirstOrThrow();
        return { project, brand };
      },
    );

    const service = { role: 'app_service' } as const;
    const requestId = await this.database.actAs(service, (tx) =>
      openRequest(
        tx,
        {
          workspaceId: project.workspaceId,
          projectId: project.id,
          profileId,
          kind: 'text',
          input: { pieceId, tone },
          credits: REWRITE_CREDITS,
          usd: REWRITE_MAX_USD,
        },
        this.dailyBudget,
      ),
    );
    const { options, costUsd } = await this.model
      .rewrite({
        text,
        tone,
        locale: locale ?? brand.locale,
        voice: brand.voice ?? '',
      })
      .catch((error: unknown) => {
        this.logger.error(`AI request ${requestId} failed`, error);
        return { options: null, costUsd: undefined };
      });
    await this.database.actAs(service, (tx) =>
      closeRequest(tx, requestId, {
        status: options ? 'done' : 'failed',
        credits: options ? REWRITE_CREDITS : 0,
        usd: costUsd,
        error: options ? undefined : 'ai.failed',
      }),
    );
    if (!options) {
      throw new AppError(
        HttpStatus.BAD_GATEWAY,
        'ai.failed',
        'The AI did not answer. No credits were used',
      );
    }
    return { options };
  }
}
