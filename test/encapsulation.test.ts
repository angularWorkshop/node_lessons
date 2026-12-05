import { describe, it, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import Fastify, { type FastifyInstance } from 'fastify';
import { buildApp } from '../src/app.ts';
import { IdempotencyStore } from '../src/idempotency.ts';
import idempotencyPlugin from '../src/plugins/idempotency.ts';
import storePlugin from '../src/plugins/store.ts';
import { RoomStore } from '../src/rooms.ts';
import roomsRoutes from '../src/routes/rooms.ts';
import { UserStore } from '../src/users.ts';

const apps: FastifyInstance[] = [];
afterEach(async () => {
  await Promise.all(apps.splice(0).map((a) => a.close()));
});
const track = (app: FastifyInstance) => (apps.push(app), app);

describe('декоратор idempotency', () => {
  it('плагин idempotency (fp, name "idempotency") на голом Fastify декорирует корень', async () => {
    const app = track(Fastify());
    app.register(idempotencyPlugin);
    await app.ready();
    assert.ok(app.idempotency instanceof IdempotencyStore);
    assert.equal(app.hasPlugin('idempotency'), true);
  });

  it('в buildApp он живёт внутри плагина комнат: у корня декоратора нет', async () => {
    const app = track(buildApp());
    await app.ready();
    assert.equal(app.hasDecorator('idempotency'), false);
    assert.equal(app.hasDecorator('rooms'), true, 'store по-прежнему на корне');
  });

  it('соседний плагин его не видит', async () => {
    const app = track(buildApp());
    let seen: boolean | undefined;
    app.register(async (sibling) => {
      seen = sibling.hasDecorator('idempotency');
    });
    await app.ready();
    assert.equal(seen, false);
  });

  it('плагин комнат можно смонтировать дважды: у каждого свои ключи', async () => {
    const app = track(Fastify());
    app.register(storePlugin, { rooms: new RoomStore() });
    app.register(roomsRoutes, { prefix: '/v1/rooms' });
    app.register(roomsRoutes, { prefix: '/v2/rooms' });
    const send = (url: string, name: string) =>
      app.inject({ method: 'POST', url, payload: { name, capacity: 4 }, headers: { 'idempotency-key': 'same-key' } });
    assert.equal((await send('/v1/rooms', 'Альфа')).statusCode, 201);
    assert.equal((await send('/v2/rooms', 'Бета')).statusCode, 201, 'на /v2 тот же ключ — новый, а не 422');
    const replay = await send('/v1/rooms', 'Альфа');
    assert.equal(replay.headers['idempotency-replayed'], 'true');
    assert.equal(app.rooms.list().length, 2);
  });

  it('в buildApp повтор POST с ключом по-прежнему отдаёт сохранённый ответ', async () => {
    const app = track(buildApp());
    const send = () =>
      app.inject({ method: 'POST', url: '/rooms', payload: { name: 'Альфа', capacity: 4 }, headers: { 'idempotency-key': 'k' } });
    await send();
    const second = await send();
    assert.equal(second.statusCode, 201);
    assert.equal(second.headers['idempotency-replayed'], 'true');
  });
});

describe('хук внутри плагина пользователей', () => {
  it('/users, /users/1 и даже 404 /users/99 — cache-control: no-store', async () => {
    const users = new UserStore();
    users.create({ email: 'anna@example.com', role: 'user', passwordHash: 'x' });
    const app = track(buildApp({ users }));
    for (const url of ['/users', '/users/1', '/users/99']) {
      const res = await app.inject({ method: 'GET', url });
      assert.equal(res.headers['cache-control'], 'no-store', url);
    }
  });

  it('ответы /rooms этот заголовок не получают', async () => {
    const store = new RoomStore();
    store.create({ name: 'Альфа', capacity: 4, equipment: [] });
    const app = track(buildApp({ store }));
    for (const url of ['/rooms', '/rooms/1']) {
      const res = await app.inject({ method: 'GET', url });
      assert.equal(res.statusCode, 200);
      assert.equal(res.headers['cache-control'], undefined, url);
    }
  });
});
