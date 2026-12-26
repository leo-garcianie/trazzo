import type { Server } from 'node:http';
import type { INestApplication } from '@nestjs/common';
import { fileUrlSchema, membersSchema, meSchema } from '@trazzo/contracts';
import { createTestApp } from './app.js';
import { createPeople, type People, type Person } from './people.js';
import type { FakeStorage } from './storage.js';

const JPEG = Buffer.from('\xFF\xD8\xFF\xE0', 'latin1').toString('base64');

describe('Photo of a person (e2e)', () => {
  let app: INestApplication<Server>;
  let storage: FakeStorage;
  let people: People;

  beforeAll(async () => {
    const test = await createTestApp();
    ({ app, storage } = test);
    people = createPeople(test);
  });
  afterAll(() => app.close());

  const save = async (person: Person) =>
    meSchema.parse(
      (await person.put('/me/photo', { image: JPEG }).expect(200)).body,
    ).profile.photo;
  const pathOf = (person: Person, photo: string | null) =>
    `people/${person.id}/${photo}`;
  const waiting = async () =>
    (
      await people.service((tx) =>
        tx.selectFrom('app.deleted_files').select('storage_path').execute(),
      )
    ).map(({ storage_path }) => storage_path);

  it('is seen by who shares a workspace, and nobody else', async () => {
    const team = await people.newTeam();
    const viewer = await team.join('viewer');
    const stranger = await people.newPerson();
    await stranger.get('/me').expect(200);
    const address = `/people/${team.owner.id}/photo`;
    await viewer.get(address).expect(404);

    const photo = await save(team.owner);
    expect(storage.files.has(pathOf(team.owner, photo))).toBe(true);
    const { members } = membersSchema.parse(
      (await viewer.get(`${team.path}/members`)).body,
    );
    expect(members.map((member) => member.photo)).toEqual([photo, null]);
    const { url } = fileUrlSchema.parse(
      (await viewer.get(address).expect(200)).body,
    );
    expect(url).toContain(pathOf(team.owner, photo));
    await stranger.get(address).expect(404);
  });

  it('does not leave the old ones behind', async () => {
    const person = await people.newPerson();
    const first = await save(person);
    expect(await waiting()).not.toContain(pathOf(person, first));
    const second = await save(person);
    expect(second).not.toBe(first);
    expect(await waiting()).toContain(pathOf(person, first));
    const { body } = await person.delete('/me/photo').expect(200);
    expect(meSchema.parse(body).profile.photo).toBeNull();
    expect(await waiting()).toContain(pathOf(person, second));

    const third = await save(person);
    const { id } = (await people.myWorkspaces(person))[0];
    await person.delete('/me', { deleteWorkspaces: [id] }).expect(204);
    expect(await waiting()).toContain(pathOf(person, third));
  });

  it('is a small JPEG', async () => {
    const person = await people.newPerson();
    const png = Buffer.from('\x89PNG\r\n\x1A\n', 'latin1').toString('base64');
    for (const image of [png, 'no base64!', 'A'.repeat(90_004)])
      await person.put('/me/photo', { image }).expect(400);
  });
});
