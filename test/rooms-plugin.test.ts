import { describe, it, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import Fastify, { type FastifyInstance } from 'fastify';
import { buildApp } from '../src/app.ts';
import { RoomStore } from '../src/rooms.ts';
import roomsRoutes from '../src/routes/rooms.ts';
import usersRoutes from '../src/routes/users.ts';
import { UserStore } from '../src/users.ts';

const apps: FastifyInstance[] = [];
afterEach(async () => {
  await Promise.all(apps.splice(0).map((a) => a.close()));
});
const track = (app: FastifyInstance) => (apps.push(app), app);

function seededRooms() {
  const store = new RoomStore();
  store.create({ name: 'Альфа', capacity: 4, equipment: [] });
  store.create({ name: 'Бета', capacity: 8, equipment: [] });
  return store;
}

describe('плагин комнат', () => {
  it('монтируется на любой префикс: /api/v2/rooms и /api/v2/rooms/1', async () => {
    const app = track(Fastify());
    app.register(roomsRoutes, { prefix: '/api/v2/rooms', store: seededRooms() });
    const list = await app.inject({ method: 'GET', url: '/api/v2/rooms' });
    assert.equal(list.statusCode, 200);
    assert.equal(list.json().total, 2);
    const one = await app.inject({ method: 'GET', url: '/api/v2/rooms/1' });
    assert.equal(one.statusCode, 200);
    assert.equal(one.json().name, 'Альфа');
  });

  it('Location учитывает префикс монтирования', async () => {
    const app = track(Fastify());
    app.register(roomsRoutes, { prefix: '/api/v2/rooms', store: seededRooms() });
    const res = await app.inject({ method: 'POST', url: '/api/v2/rooms', payload: { name: 'Гамма', capacity: 6 } });
    assert.equal(res.statusCode, 201);
    assert.equal(res.headers['location'], '/api/v2/rooms/3');
  });

  it('хранилище приходит через опции: два монтирования — два независимых хранилища', async () => {
    const app = track(Fastify());
    app.register(roomsRoutes, { prefix: '/a', store: seededRooms() });
    app.register(roomsRoutes, { prefix: '/b', store: new RoomStore() });
    await app.inject({ method: 'POST', url: '/b', payload: { name: 'Гамма', capacity: 6 } });
    assert.equal((await app.inject({ method: 'GET', url: '/a' })).json().total, 2);
    assert.equal((await app.inject({ method: 'GET', url: '/b' })).json().total, 1);
  });
});

describe('плагин пользователей', () => {
  it('монтируется на /people, отдаёт пользователей без passwordHash', async () => {
    const users = new UserStore();
    users.create({ email: 'anna@example.com', role: 'user', passwordHash: 'secret-hash' });
    const app = track(Fastify());
    app.register(usersRoutes, { prefix: '/people', users });
    const one = await app.inject({ method: 'GET', url: '/people/1' });
    assert.deepEqual(one.json(), { id: 1, email: 'anna@example.com', role: 'user' });
    assert.equal((await app.inject({ method: 'GET', url: '/people' })).json().total, 1);
  });
});

describe('buildApp собирает плагины', () => {
  it('/rooms, /rooms/1, /users — как раньше', async () => {
    const users = new UserStore();
    users.create({ email: 'admin@example.com', role: 'admin', passwordHash: 'x' });
    const app = track(buildApp({ store: seededRooms(), users }));
    assert.equal((await app.inject({ method: 'GET', url: '/rooms' })).json().total, 2);
    assert.equal((await app.inject({ method: 'GET', url: '/rooms/2' })).json().name, 'Бета');
    assert.equal((await app.inject({ method: 'GET', url: '/users' })).json().total, 1);
    const created = await app.inject({ method: 'POST', url: '/rooms', payload: { name: 'Гамма', capacity: 6 } });
    assert.equal(created.headers['location'], '/rooms/3');
  });

  it('405 и 404 работают и для маршрутов из плагинов', async () => {
    const app = track(buildApp({ store: seededRooms() }));
    const res = await app.inject({ method: 'DELETE', url: '/rooms' });
    assert.equal(res.statusCode, 405);
    assert.equal(res.headers['allow'], 'GET, HEAD, POST');
    assert.equal((await app.inject({ method: 'POST', url: '/users/1' })).headers['allow'], 'GET, HEAD');
    assert.equal((await app.inject({ method: 'GET', url: '/rooms/1/extra' })).statusCode, 404);
  });

  it('ошибки из плагина идут в общий обработчик: 404, 400 и 409 в формате { error }', async () => {
    const app = track(buildApp({ store: seededRooms() }));
    assert.equal((await app.inject({ method: 'GET', url: '/rooms/99' })).json().error.code, 'NOT_FOUND');
    assert.equal((await app.inject({ method: 'GET', url: '/rooms/abc' })).json().error.code, 'VALIDATION');
    const dup = await app.inject({ method: 'POST', url: '/rooms', payload: { name: 'альфа', capacity: 3 } });
    assert.equal(dup.json().error.code, 'CONFLICT');
  });
});
