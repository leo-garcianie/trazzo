import { createHmac, timingSafeEqual } from 'node:crypto';
import { HttpStatus, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Request } from 'express';
import type { Env } from '../config/env.js';
import { AppError } from '../errors/app-error.js';

/** Someone who opened a client link, and their name once they gave it. */
export type Share = { linkId: string; clientId: string | null };

/**
 * A client link is the id of the link plus a signature, so nobody can guess
 * one and the database keeps no secret. The same goes for the cookie that
 * remembers who the client said they are.
 */
@Injectable()
export class ShareTokens {
  private readonly secret: string;

  constructor(config: ConfigService<Env, true>) {
    this.secret = config.get('SHARE_LINK_SECRET', { infer: true });
  }

  link(linkId: string) {
    return this.sign('link', linkId);
  }

  client(linkId: string, clientId: string) {
    return this.sign(`client:${linkId}`, clientId);
  }

  /** Reads `Authorization: Share <token>` and the cookie of that link. */
  read(request: Request): Share {
    const { authorization, cookie = '' } = request.headers;
    const token = /^Share (\S+)$/i.exec(authorization ?? '')?.[1];
    const linkId = token && this.verify('link', token);
    if (!linkId) throw shareUnavailable();
    const name = clientCookie(linkId);
    const value = cookie
      .split('; ')
      .find((part) => part.startsWith(`${name}=`))
      ?.slice(name.length + 1);
    const clientId = value ? this.verify(`client:${linkId}`, value) : null;
    return { linkId, clientId };
  }

  private sign(purpose: string, id: string) {
    const code = Buffer.from(id.replaceAll('-', ''), 'hex');
    return Buffer.concat([code, this.mac(purpose, id)]).toString('base64url');
  }

  private verify(purpose: string, token: string) {
    const bytes = Buffer.from(token, 'base64url');
    if (bytes.length !== 48) return null;
    const id = bytes
      .toString('hex', 0, 16)
      .replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5');
    const valid = timingSafeEqual(bytes.subarray(16), this.mac(purpose, id));
    return valid ? id : null;
  }

  private mac(purpose: string, id: string) {
    return createHmac('sha256', this.secret)
      .update(`${purpose}:${id}`)
      .digest();
  }
}

/** One per link, so a client of two projects keeps both. */
export function clientCookie(linkId: string) {
  return `trazzo_client_${linkId}`;
}

/** Wrong, expired and revoked links all look the same from outside. */
export function shareUnavailable() {
  return new AppError(
    HttpStatus.NOT_FOUND,
    'share.unavailable',
    'The link does not work anymore',
  );
}
