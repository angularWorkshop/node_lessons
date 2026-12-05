/**
 * Тесты CRUD комнат из прошлого упражнения, переписанные на хелперы:
 * ни beforeEach/afterEach, ни глобального app — каждый тест сам говорит, какие данные ему нужны.
 * Запуск: npm run test:spec
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { buildTestApp, createRoom, makeRoom } from './helpers.ts';

describe('GET', () => {
  it('GET /rooms — конверт со всеми комнатами', async (t) => {
    const app = buildTestApp(t, { rooms: [makeRoom({ name: 'Альфа' }), makeRoom({ name: 'Бета' })] });
    const res = await app.inject({ method: 'GET', url: '/rooms' });
    assert.equal(res.json().total, 2);
  });

  it('GET /rooms/:id — 200 и комната, несуществующая — 404 NOT_FOUND', async (t) => {
    const app = buildTestApp(t);
    const room = await createRoom(app);
    assert.deepEqual((await app.inject({ method: 'GET', url: `/rooms/${room.id}` })).json(), room);
    const missing = await app.inject({ method: 'GET', url: '/rooms/99' });
    assert.equal(missing.statusCode, 404);
    assert.equal(missing.json().error.code, 'NOT_FOUND');
  });
});

describe('POST', () => {
  it('создаёт комнату: 201, Location и тело', async (t) => {
    const app = buildTestApp(t);
    const res = await app.inject({ method: 'POST', url: '/rooms', payload: makeRoom({ name: 'Гамма' }) });
    assert.equal(res.statusCode, 201);
    assert.equal(res.headers['location'], `/rooms/${res.json().id}`);
    assert.equal(res.json().name, 'Гамма');
  });

  it('занятое имя (в другом регистре) — 409 CONFLICT, комната не создаётся', async (t) => {
    const app = buildTestApp(t, { rooms: [makeRoom({ name: 'Альфа' })] });
    const res = await app.inject({ method: 'POST', url: '/rooms', payload: makeRoom({ name: 'АЛЬФА' }) });
    assert.equal(res.statusCode, 409);
    assert.equal((await app.inject({ method: 'GET', url: '/rooms' })).json().total, 1);
  });
});

describe('PATCH / PUT / DELETE', () => {
  it('PATCH с capacity: -5 — 400, комната не меняется', async (t) => {
    const app = buildTestApp(t);
    const room = await createRoom(app, { capacity: 4 });
    const res = await app.inject({ method: 'PATCH', url: `/rooms/${room.id}`, payload: { capacity: -5 } });
    assert.equal(res.statusCode, 400);
    assert.equal((await app.inject({ method: 'GET', url: `/rooms/${room.id}` })).json().capacity, 4);
  });

  it('PATCH меняет только переданное поле', async (t) => {
    const app = buildTestApp(t);
    const room = await createRoom(app, { equipment: ['tv'] });
    const res = await app.inject({ method: 'PATCH', url: `/rooms/${room.id}`, payload: { capacity: 6 } });
    assert.deepEqual(res.json(), { ...room, capacity: 6 });
  });

  it('PUT заменяет комнату целиком', async (t) => {
    const app = buildTestApp(t);
    const room = await createRoom(app, { equipment: ['tv'] });
    const res = await app.inject({ method: 'PUT', url: `/rooms/${room.id}`, payload: { name: room.name, capacity: 5 } });
    assert.deepEqual(res.json().equipment, []);
  });

  it('DELETE — 204, после него GET даёт 404', async (t) => {
    const app = buildTestApp(t);
    const room = await createRoom(app);
    assert.equal((await app.inject({ method: 'DELETE', url: `/rooms/${room.id}` })).statusCode, 204);
    assert.equal((await app.inject({ method: 'GET', url: `/rooms/${room.id}` })).statusCode, 404);
  });
});
