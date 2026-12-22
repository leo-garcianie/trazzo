import type { Server } from 'node:http';
import {
  Body,
  Controller,
  Get,
  HttpStatus,
  Logger,
  Post,
  type INestApplication,
} from '@nestjs/common';
import { errorSchema, healthSchema } from '@trazzo/contracts';
import request from 'supertest';
import { z } from 'zod';
import { Access } from './../src/access/access.js';
import { AppError } from './../src/errors/app-error.js';
import { createTestApp } from './app.js';

const sampleSchema = z.strictObject({ name: z.string().min(1) });

// Routes that fail on purpose; they only exist in this test.
@Access('public')
@Controller('sample')
class SampleController {
  @Post()
  create(@Body({ schema: sampleSchema }) body: z.infer<typeof sampleSchema>) {
    return body;
  }

  @Get('conflict')
  conflict() {
    throw new AppError(HttpStatus.CONFLICT, 'sample.conflict', 'Changed', {
      revision: 8,
    });
  }

  @Get('crash')
  crash() {
    throw new Error('password=secret');
  }
}

@Controller('undeclared')
class UndeclaredController {
  @Get()
  read() {
    return 'private';
  }
}

describe('API (e2e)', () => {
  let app: INestApplication<Server>;

  beforeAll(async () => {
    ({ app } = await createTestApp([SampleController, UndeclaredController]));
  });

  afterEach(() => vi.restoreAllMocks());
  afterAll(() => app.close());

  const api = () => request(app.getHttpServer());

  it('reports that it is healthy', async () => {
    const res = await api().get('/api/v1/health').expect(200);
    expect(healthSchema.parse(res.body)).toEqual({ status: 'ok' });
  });

  it('closes a route that does not declare who can use it', async () => {
    vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    const res = await api().get('/api/v1/undeclared').expect(403);
    expect(errorSchema.parse(res.body).code).toBe('permission.denied');
  });

  it('accepts valid data', async () => {
    const res = await api().post('/api/v1/sample').send({ name: 'Trazzo' });
    expect(res.status).toBe(201);
    expect(res.body).toEqual({ name: 'Trazzo' });
  });

  it('says which field is not valid', async () => {
    const res = await api().post('/api/v1/sample').send({ name: '' });
    expect(res.status).toBe(400);
    const error = errorSchema.parse(res.body);
    expect(error.code).toBe('request.invalid');
    expect(error.details.issues).toMatchObject([{ path: ['name'] }]);
  });

  it('rejects unknown fields', async () => {
    const res = await api()
      .post('/api/v1/sample')
      .send({ name: 'Trazzo', role: 'owner' });
    expect(res.status).toBe(400);
  });

  it('rejects malformed JSON', async () => {
    const res = await api()
      .post('/api/v1/sample')
      .type('json')
      .send('{"name":');
    expect(res.status).toBe(400);
    expect(errorSchema.parse(res.body).code).toBe('request.invalid');
  });

  it('answers unknown routes with the same shape', async () => {
    const res = await api().get('/api/v1/nothing-here').expect(404);
    expect(errorSchema.parse(res.body).code).toBe('resource.not_found');
  });

  it('keeps the code and details of an expected failure', async () => {
    const res = await api().get('/api/v1/sample/conflict').expect(409);
    expect(errorSchema.parse(res.body)).toMatchObject({
      code: 'sample.conflict',
      message: 'Changed',
      details: { revision: 8 },
    });
  });

  it('logs an unexpected failure without revealing it', async () => {
    const log = vi
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);
    const res = await api().get('/api/v1/sample/crash').expect(500);
    const error = errorSchema.parse(res.body);
    expect(error.code).toBe('internal.error');
    expect(JSON.stringify(res.body)).not.toContain('secret');
    expect(log.mock.calls[0]?.[0]).toContain(error.requestId);
  });
});
