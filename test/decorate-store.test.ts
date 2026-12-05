import { describe, it, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import Fastify, { type FastifyInstance } from 'fastify';
import { buildApp } from '../src/app.ts';
import storePlugin from '../src/plugins/store.ts';
import { RoomStore } from '../src/rooms.ts';
import roomsRoutes from '../src/routes/rooms.ts';
import { UserStore } from '../src/users.ts';

const apps: FastifyInstance[] = [];
afterEach(async () => {
  await Promise.all(apps.splice(0).map((a) => a.close()));
});
const track = (app: FastifyInstance) => (apps.push(app), app);

describe('плагин store', () => {
  it('на голом Fastify декорирует корень: app.rooms и app.users — переданные хранилища', async () => {
    const rooms = new RoomStore();
    const users = new UserStore();
    const app = track(Fastify());
    app.register(storePlugin, { rooms, users });
    await app.ready();
    assert.equal(app.rooms, rooms);
    assert.equal(app.users, users);
  });

  it('без опций создаёт пустые хранилища', async () => {
    const app = track(Fastify());
    app.register(storePlugin, {});
    await app.ready();
    assert.ok(app.rooms instanceof RoomStore);
    assert.ok(app.users instanceof UserStore);
    assert.equal(app.rooms.list().length, 0);
  });

  it('обёрнут в fastify-plugin с именем store: app.hasPlugin("store")', async () => {
    const app = track(Fastify());
    app.register(storePlugin, {});
    await app.ready();
    assert.equal(app.hasPlugin('store'), true);
  });
});

describe('маршруты берут хранилище из декоратора', () => {
  it('roomsRoutes после store: POST через HTTP виден в app.rooms', async () => {
    const app = track(Fastify());
    app.register(storePlugin, {});
    app.register(roomsRoutes, { prefix: '/r' });
    const res = await app.inject({ method: 'POST', url: '/r', payload: { name: 'Альфа', capacity: 4 } });
    assert.equal(res.statusCode, 201);
    assert.deepEqual(
      app.rooms.list().map((r) => r.name),
      ['Альфа'],
    );
  });

  it('roomsRoutes без store — понятная ошибка при старте, а не undefined в рантайме', async () => {
    const app = track(Fastify());
    app.register(roomsRoutes, { prefix: '/r' });
    await assert.rejects(async () => {
      await app.ready();
    }, /store/);
  });

  it('buildApp({ store, users }) — те же объекты в app.rooms / app.users, маршруты их используют', async () => {
    const store = new RoomStore();
    store.create({ name: 'Альфа', capacity: 4, equipment: [] });
    const users = new UserStore();
    users.create({ email: 'anna@example.com', role: 'user', passwordHash: 'x' });
    const app = track(buildApp({ store, users }));
    await app.ready();
    assert.equal(app.rooms, store);
    assert.equal(app.users, users);
    assert.equal((await app.inject({ method: 'GET', url: '/rooms' })).json().total, 1);
    assert.equal((await app.inject({ method: 'GET', url: '/users/1' })).json().email, 'anna@example.com');
  });
});
