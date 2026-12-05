import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../src/app.ts';
import { RoomStore } from '../src/rooms.ts';

let app: FastifyInstance;

beforeEach(() => {
  const store = new RoomStore();
  store.create({ name: 'Альфа', capacity: 4, equipment: ['tv'] });
  store.create({ name: 'Бета', capacity: 8, equipment: ['projector'] });
  app = buildApp({ store });
});

afterEach(() => app.close());

describe('чтение', () => {
  it('GET /rooms — конверт { items, total, limit, offset }', async () => {
    const res = await app.inject({ method: 'GET', url: '/rooms?minCapacity=5' });
    assert.equal(res.statusCode, 200);
    assert.deepEqual(res.json(), {
      items: [{ id: 2, name: 'Бета', capacity: 8, equipment: ['projector'] }],
      total: 1,
      limit: 20,
      offset: 0,
    });
  });

  it('GET /rooms/2 — 200 и комната', async () => {
    const res = await app.inject({ method: 'GET', url: '/rooms/2' });
    assert.equal(res.statusCode, 200);
    assert.match(String(res.headers['content-type']), /^application\/json/);
    assert.deepEqual(res.json(), { id: 2, name: 'Бета', capacity: 8, equipment: ['projector'] });
  });

  it('GET /rooms/99 — 404 NOT_FOUND, GET /rooms/abc — 400 VALIDATION', async () => {
    const missing = await app.inject({ method: 'GET', url: '/rooms/99' });
    assert.equal(missing.statusCode, 404);
    assert.equal(missing.json().error.code, 'NOT_FOUND');
    const bad = await app.inject({ method: 'GET', url: '/rooms/abc' });
    assert.equal(bad.statusCode, 400);
    assert.equal(bad.json().error.code, 'VALIDATION');
  });
});

describe('создание', () => {
  it('POST /rooms — 201, Location и созданная комната', async () => {
    const res = await app.inject({ method: 'POST', url: '/rooms', payload: { name: 'Гамма', capacity: 12 } });
    assert.equal(res.statusCode, 201);
    assert.equal(res.headers['location'], '/rooms/3');
    assert.deepEqual(res.json(), { id: 3, name: 'Гамма', capacity: 12, equipment: [] });
    assert.equal((await app.inject({ method: 'GET', url: '/rooms/3' })).statusCode, 200);
  });

  it('POST с ошибками в теле — 400 VALIDATION со всеми полями в details', async () => {
    const res = await app.inject({ method: 'POST', url: '/rooms', payload: { capacity: 0 } });
    assert.equal(res.statusCode, 400);
    const { error } = res.json();
    assert.equal(error.code, 'VALIDATION');
    const fields = error.details.map((d: { field: string }) => d.field).sort();
    assert.deepEqual(fields, ['capacity', 'name']);
  });

  it('POST с занятым именем — 409 CONFLICT', async () => {
    const res = await app.inject({ method: 'POST', url: '/rooms', payload: { name: 'альфа', capacity: 3 } });
    assert.equal(res.statusCode, 409);
    assert.equal(res.json().error.code, 'CONFLICT');
  });

  it('POST не в JSON — 415 от самого Fastify, в формате { error }', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/rooms',
      payload: 'name=Гамма',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
    });
    assert.equal(res.statusCode, 415);
    assert.equal(typeof res.json().error.code, 'string');
  });

  it('повтор POST с тем же Idempotency-Key — тот же ответ и idempotency-replayed: true', async () => {
    const send = () =>
      app.inject({ method: 'POST', url: '/rooms', payload: { name: 'Гамма', capacity: 12 }, headers: { 'idempotency-key': 'k-1' } });
    const first = await send();
    const second = await send();
    assert.equal(second.statusCode, 201);
    assert.deepEqual(second.json(), first.json());
    assert.equal(second.headers['location'], '/rooms/3');
    assert.equal(second.headers['idempotency-replayed'], 'true');
    assert.equal((await app.inject({ method: 'GET', url: '/rooms' })).json().total, 3);
  });
});

describe('изменение и удаление', () => {
  it('PATCH /rooms/1 меняет только переданные поля', async () => {
    const res = await app.inject({ method: 'PATCH', url: '/rooms/1', payload: { capacity: 6 } });
    assert.equal(res.statusCode, 200);
    assert.deepEqual(res.json(), { id: 1, name: 'Альфа', capacity: 6, equipment: ['tv'] });
  });

  it('PUT /rooms/1 заменяет комнату целиком, PUT /rooms/99 — 404', async () => {
    const res = await app.inject({ method: 'PUT', url: '/rooms/1', payload: { name: 'Альфа', capacity: 5 } });
    assert.equal(res.statusCode, 200);
    assert.deepEqual(res.json(), { id: 1, name: 'Альфа', capacity: 5, equipment: [] });
    const missing = await app.inject({ method: 'PUT', url: '/rooms/99', payload: { name: 'Новая', capacity: 5 } });
    assert.equal(missing.statusCode, 404);
  });

  it('DELETE /rooms/1 — 204 без тела, затем GET и повторный DELETE — 404', async () => {
    const res = await app.inject({ method: 'DELETE', url: '/rooms/1' });
    assert.equal(res.statusCode, 204);
    assert.equal(res.body, '');
    assert.equal((await app.inject({ method: 'GET', url: '/rooms/1' })).statusCode, 404);
    assert.equal((await app.inject({ method: 'DELETE', url: '/rooms/1' })).statusCode, 404);
  });
});

describe('фабрика', () => {
  it('buildApp не слушает порт и каждый раз создаёт новое приложение', async () => {
    const other = buildApp();
    await other.ready();
    assert.equal(other.server.listening, false);
    assert.equal((await other.inject({ method: 'GET', url: '/rooms' })).json().total, 0);
    await other.close();
  });
});
