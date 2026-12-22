import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';
import {
  movePieceSchema,
  updatePieceSchema,
  type MovePiece,
  type Piece,
  type UpdatePiece,
} from '@trazzo/contracts';
import { Access, CurrentSession } from '../access/access.js';
import type { Session } from '../access/session.js';
import { PiecesService } from './pieces.service.js';

@Access('session')
@Controller('pieces')
export class PiecesController {
  constructor(private readonly pieces: PiecesService) {}

  @Get(':id')
  get(
    @CurrentSession() session: Session,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<Piece> {
    return this.pieces.get(session, id);
  }

  @Patch(':id')
  update(
    @CurrentSession() session: Session,
    @Param('id', ParseUUIDPipe) id: string,
    @Body({ schema: updatePieceSchema }) changes: UpdatePiece,
  ): Promise<Piece> {
    return this.pieces.update(session, id, changes);
  }

  @Post(':id/move')
  @HttpCode(HttpStatus.OK)
  move(
    @CurrentSession() session: Session,
    @Param('id', ParseUUIDPipe) id: string,
    @Body({ schema: movePieceSchema }) move: MovePiece,
  ): Promise<Piece> {
    return this.pieces.move(session, id, move);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  delete(
    @CurrentSession() session: Session,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.pieces.delete(session, id);
  }

  @Post(':id/restore')
  @HttpCode(HttpStatus.OK)
  restore(
    @CurrentSession() session: Session,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<Piece> {
    return this.pieces.restore(session, id);
  }
}
