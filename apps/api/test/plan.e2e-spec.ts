import { randomUUID } from 'node:crypto';
import { Logger } from '@nestjs/common';
import { usageSchema, workspacePlanSchema } from '@trazzo/contracts';
import request from 'supertest';
import type { PaidPlan } from './../src/billing/payments.js';
import { syncPayments } from './../src/billing/sync-payments.js';
import { DatabaseService } from './../src/database/database.service.js';
import { createTestApp } from './app.js';
import { createPeople, type People, type Person } from './people.js';

describe('Plan (e2e)', () => {
  let test: Awaited<ReturnType<typeof createTestApp>>;
  let people: People;

  beforeAll(async () => {
    test = await createTestApp();
    people = createPeople(test);
  });
  beforeEach(() => {
    test.payments.ready = true;
    test.payments.checkouts.length = 0;
  });
  afterEach(() => vi.restoreAllMocks());
  afterAll(() => test.app.close());

  const day = (days: number) =>
    new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);
  const notify = (subscriptionId: string | null, id: string = randomUUID()) =>
    request(test.app.getHttpServer())
      .post('/api/v1/webhooks/stripe')
      .set('Stripe-Signature', 'valid')
      .send({ id, type: 'customer.subscription.updated', subscriptionId });
  const sync = () => syncPayments(test.app.get(DatabaseService), test.payments);

  /** A workspace, and what Stripe knows about it. */
  async function newWorkspace() {
    const owner = await people.newPerson();
    const [{ id }] = await people.myWorkspaces(owner);
    const path = `/workspaces/${id}`;
    const read = async () =>
      workspacePlanSchema.parse(
        (await owner.get(`${path}/plan`).expect(200)).body,
      );
    const credits = async () =>
      usageSchema.parse((await owner.get(`${path}/usage`)).body).credits;
    /** Changes the subscription in Stripe, which then notifies us. */
    const pay = async (changes: Partial<PaidPlan> = {}) => {
      const subscriptionId = changes.id ?? `sub_${id}`;
      const before = test.payments.plans.get(subscriptionId) ?? {
        id: subscriptionId,
        customerId: `cus_${id}`,
        workspaceId: id,
        status: 'active',
        paid: true,
        ending: false,
        seats: 1,
        startsOn: day(0),
        endsOn: day(30),
      };
      test.payments.plans.set(subscriptionId, { ...before, ...changes });
      await notify(subscriptionId).expect(204);
    };
    const join = async (role: 'editor' | 'viewer') => {
      const person = await people.newPerson();
      const invitation = { email: person.email, role };
      const res = await owner
        .post(`${path}/invitations`, invitation)
        .expect(201);
      const { token } = res.body as { token: string };
      await person.post('/invitations/accept', { token }).expect(200);
      return person;
    };
    return { id, path, owner, read, credits, pay, join };
  }

  it('goes to Team only when Stripe says it was paid', async () => {
    const { id, path, owner, read, credits, pay } = await newWorkspace();
    expect(await read()).toMatchObject({ plan: 'free', hasReceipts: false });
    const { body } = await owner.post(`${path}/plan/checkout`).expect(200);
    expect(body).toEqual({ url: 'https://checkout.stripe.test/1' });
    const page = `http://localhost:3000/w/${id}/settings/plan`;
    expect(test.payments.checkouts).toEqual([
      {
        workspaceId: id,
        seats: 1,
        customerId: null,
        email: owner.email,
        successUrl: `${page}?checkout=done`,
        cancelUrl: page,
      },
    ]);
    await pay({ status: 'waiting', paid: false });
    expect((await read()).plan).toBe('free');

    await pay({ status: 'active', paid: true });
    expect(await read()).toEqual({
      plan: 'team',
      status: 'active',
      seats: 1,
      renewsOn: day(30),
      ending: false,
      hasReceipts: true,
    });
    // The 100 of Free were from today too: only the rest is added.
    expect(await credits()).toMatchObject({ left: 2500, granted: 2500 });
    const again = await owner.post(`${path}/plan/checkout`).expect(409);
    expect(again.body).toMatchObject({ code: 'plan.already_team' });
    const portal = await owner.post(`${path}/plan/portal`).expect(200);
    expect(portal.body).toEqual({
      url: `https://billing.stripe.test/cus_${id}`,
    });
  });

  it('ignores false and repeated notices, and accepts retries', async () => {
    const { id, read, credits, pay } = await newWorkspace();
    const bad = await request(test.app.getHttpServer())
      .post('/api/v1/webhooks/stripe')
      .set('Stripe-Signature', 'false')
      .send({ id: 'evt', type: 'invoice.paid', subscriptionId: `sub_${id}` })
      .expect(400);
    expect(bad.body).toMatchObject({ code: 'webhook.bad_signature' });
    await notify(null).expect(204);

    // Stripe does not answer: the notice is not taken as read.
    vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    const event = randomUUID();
    await notify(`sub_${id}`, event).expect(500);
    await pay();
    test.payments.plans.get(`sub_${id}`)!.ending = true;
    await notify(`sub_${id}`, event).expect(204);
    expect((await read()).ending).toBe(true);
    test.payments.plans.get(`sub_${id}`)!.ending = false;
    await notify(`sub_${id}`, event).expect(204);
    expect((await read()).ending).toBe(true);
    expect((await credits()).left).toBe(2500);
  });

  it('gives the credits of each month when it is paid', async () => {
    const { read, credits, pay } = await newWorkspace();
    await pay();
    const next = { startsOn: day(30), endsOn: day(60) };
    await pay({ ...next, paid: false });
    expect((await credits()).renewsOn).toBe(day(30));
    await pay({ status: 'past_due' });
    expect(await read()).toMatchObject({ plan: 'team', status: 'past_due' });
    await pay({ status: 'active', paid: true });
    await pay();
    expect(await credits()).toEqual({
      left: 2500,
      granted: 2500,
      renewsOn: day(60),
    });
    expect((await read()).status).toBe('active');
  });

  it('stays in Team until the end of the month, or changes its mind', async () => {
    const { path, owner, read, pay } = await newWorkspace();
    const free = await owner.post(`${path}/plan/downgrade`).expect(409);
    expect(free.body).toMatchObject({ code: 'plan.already_free' });
    const none = await owner.post(`${path}/plan/portal`).expect(409);
    expect(none.body).toMatchObject({ code: 'plan.no_receipts' });

    await pay();
    const leaving = await owner.post(`${path}/plan/downgrade`).expect(200);
    expect(leaving.body).toMatchObject({ plan: 'team', ending: true });
    const staying = await owner.post(`${path}/plan/resume`).expect(200);
    expect(staying.body).toMatchObject({ plan: 'team', ending: false });

    await owner.post(`${path}/plan/downgrade`).expect(200);
    await pay({ status: 'ended' });
    expect(await read()).toMatchObject({
      plan: 'free',
      ending: false,
      hasReceipts: true,
    });
    // It can come back, as the same customer.
    await owner.post(`${path}/plan/checkout`).expect(200);
    expect(test.payments.checkouts[0].customerId).toMatch(/^cus_/);
    await pay({ id: 'sub_second', status: 'active' });
    expect((await read()).plan).toBe('team');
    // Something late about the first one changes nothing.
    await pay({ ending: true });
    expect(await read()).toMatchObject({ plan: 'team', ending: false });
  });

  it('leaves the others reading when it goes back to Free', async () => {
    const { path, owner, pay, join } = await newWorkspace();
    await pay();
    const editor = await join('editor');
    const pending = await people.newPerson();
    const invited = await owner
      .post(`${path}/invitations`, { email: pending.email, role: 'editor' })
      .expect(201);
    const project = { name: 'P', template: 'blank' };
    const newProject = (person: Person) =>
      person.post(`${path}/projects`, project);
    const { body } = await newProject(editor).expect(201);
    const { id } = body as { id: string };

    await pay({ status: 'ended' });
    const denied = await newProject(editor).expect(402);
    expect(denied.body).toMatchObject({ code: 'plan.read_only' });
    await editor.patch(`/projects/${id}`, { name: 'X' }).expect(402);
    await editor.get(`/projects/${id}`).expect(200);
    const mine = await people.myWorkspaces(editor);
    expect(mine.find((w) => `/workspaces/${w.id}` === path)?.role).toBe(
      'viewer',
    );
    await owner.patch(`/projects/${id}`, { name: 'Y' }).expect(200);
    const { token } = invited.body as { token: string };
    await pending.post('/invitations/accept', { token }).expect(409);

    await pay({ status: 'active' });
    await newProject(editor).expect(201);
  });

  it('charges for the people there are', async () => {
    const { id, path, owner, read, pay, join } = await newWorkspace();
    await pay();
    await join('editor');
    const viewer = await join('viewer');
    await sync();
    expect((await read()).seats).toBe(3);
    await owner.delete(`${path}/members/${viewer.id}`).expect(204);
    await sync();
    expect((await read()).seats).toBe(2);

    // One that Stripe does not answer about does not stop the others.
    const other = await newWorkspace();
    await other.pay();
    await other.join('viewer');
    await join('viewer');
    const { plans } = test.payments;
    const lost = plans.get(`sub_${id}`)!;
    plans.delete(lost.id);
    await expect(sync()).rejects.toThrow('did not take');
    expect((await other.read()).seats).toBe(2);
    plans.set(lost.id, lost);
    await sync();
    expect((await read()).seats).toBe(3);
    test.payments.ready = false;
    await sync();
  });

  it('ends what was paid twice and what nobody uses anymore', async () => {
    const { id, owner, read, pay } = await newWorkspace();
    await pay();
    await pay({ id: 'sub_twice' });
    await sync();
    expect(test.payments.plans.get('sub_twice')!.status).toBe('ended');
    expect(test.payments.plans.get(`sub_${id}`)!.status).toBe('active');
    expect((await read()).plan).toBe('team');

    await owner.delete('/me', { deleteWorkspaces: [id] }).expect(204);
    await sync();
    expect(test.payments.plans.get(`sub_${id}`)!.status).toBe('ended');
    await pay();
    await pay({ workspaceId: null });
  });

  it('is only for owners', async () => {
    const { path, pay, join } = await newWorkspace();
    await pay();
    const editor = await join('editor');
    await editor.get(`${path}/plan`).expect(403);
    for (const action of ['checkout', 'portal', 'downgrade', 'resume']) {
      await editor.post(`${path}/plan/${action}`).expect(403);
    }
    const stranger = await people.newPerson();
    await stranger.get(`${path}/plan`).expect(404);
  });
});
