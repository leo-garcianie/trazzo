import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Patch,
} from '@nestjs/common';
import {
  deleteAccountSchema,
  updateMeSchema,
  type AccountExport,
  type DeleteAccount,
  type Me,
  type UpdateMe,
} from '@trazzo/contracts';
import { Access, CurrentSession } from '../access/access.js';
import type { Session } from '../access/session.js';
import { AccountService } from './account.service.js';

@Access('session')
@Controller('me')
export class MeController {
  constructor(private readonly account: AccountService) {}

  @Get()
  get(@CurrentSession() session: Session): Promise<Me> {
    return this.account.get(session);
  }

  @Patch()
  update(
    @CurrentSession() session: Session,
    @Body({ schema: updateMeSchema }) changes: UpdateMe,
  ): Promise<Me> {
    return this.account.update(session, changes);
  }

  @Get('export')
  @Header('Content-Disposition', 'attachment; filename="trazzo.json"')
  export(@CurrentSession() session: Session): Promise<AccountExport> {
    return this.account.export(session);
  }

  @Delete()
  @HttpCode(HttpStatus.NO_CONTENT)
  delete(
    @CurrentSession() session: Session,
    @Body({ schema: deleteAccountSchema }) { deleteWorkspaces }: DeleteAccount,
  ): Promise<void> {
    return this.account.delete(session, deleteWorkspaces);
  }
}
