import { randomUUID } from 'node:crypto';
import type { Server } from 'node:http';
import type { INestApplication } from '@nestjs/common';
import {
  meSchema,
  sentInvitationSchema,
  type MemberRole,
} from '@trazzo/contracts';
import type { CryptoKey } from 'jose';
import request from 'supertest';
import { DatabaseService } from './../src/database/database.service.js';
import type { Tx } from './../src/database/schema.js';
import { signSession } from './app.js';

type Call = (path: string, body?: object) => request.Test;
type Requests = Record<'get' | 'post' | 'put' | 'patch' | 'delete', Call>;

/** People and teams that use the app through its routes. */
export function createPeople({
  app,
  privateKey,
}: {
  app: INestApplication<Server>;
  privateKey: CryptoKey;
}) {
  const service = <T>(run: (tx: Tx) => Promise<T>) =>
    app.get(DatabaseService).actAs({ role: 'app_service' }, run);

  /** Someone who signed in, with their own requests. */
  async function newPerson({ anonymous = false } = {}) {
    const id = randomUUID();
    const email = `${id}@example.com`;
    const token = await signSession(privateKey, id, { email, anonymous });
    const call =
      (method: keyof Requests): Call =>
      (path, body) =>
        request(app.getHttpServer())
          [method](`/api/v1${path}`)
          .set('Authorization', `Bearer ${token}`)
          .send(body);
    return {
      id,
      email,
      get: call('get'),
      post: call('post'),
      put: call('put'),
      patch: call('patch'),
      delete: call('delete'),
    };
  }

  const myWorkspaces = async (person: Pick<Requests, 'get'>) =>
    meSchema.parse((await person.get('/me')).body).workspaces;

  async function newTeam() {
    const owner = await newPerson();
    const [{ id }] = await myWorkspaces(owner);
    await service((tx) =>
      tx
        .updateTable('app.subscriptions')
        .set({ plan: 'team' })
        .where('workspace_id', '=', id)
        .execute(),
    );
    const invite = async (email: string, role: MemberRole = 'editor') => {
      const res = await owner
        .post(`/workspaces/${id}/invitations`, { email, role })
        .expect(201);
      return sentInvitationSchema.parse(res.body);
    };
    const join = async (role: MemberRole) => {
      const person = await newPerson();
      const { token } = await invite(person.email, role);
      await person.post('/invitations/accept', { token }).expect(200);
      return person;
    };
    return { id, path: `/workspaces/${id}`, owner, invite, join };
  }

  return { service, newPerson, newTeam, myWorkspaces };
}

export type People = ReturnType<typeof createPeople>;
export type Person = Awaited<ReturnType<People['newPerson']>>;
export type Team = Awaited<ReturnType<People['newTeam']>>;
