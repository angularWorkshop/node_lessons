/**
 * Тесты CRUD комнат через app.inject(). Этот файл пишешь ты; грейдер (test/grader.test.ts)
 * запускает его на настоящем коде и на «мутантах» — копиях src/ с подложенными ошибками.
 * Запустить только свои тесты: npm run test:spec
 */
import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../src/app.ts';
import { RoomStore } from '../src/rooms.ts';

let app: FastifyInstance;

// Свежее приложение и хранилище на каждый тест: тесты не зависят друг от друга.
beforeEach(() => {
  const store = new RoomStore();
  store.create({ name: 'Альфа', capacity: 4, equipment: ['tv'] });
  store.create({ name: 'Бета', capacity: 8, equipment: [] });
  app = buildApp({ store });
});

afterEach(() => app.close());

describe('GET', () => {
  it('GET /rooms — конверт со всеми комнатами', async () => {
    const res = await app.inject({ method: 'GET', url: '/rooms' });
    assert.equal(res.statusCode, 200);
    assert.equal(res.json().total, 2);
    assert.deepEqual(
      res.json().items.map((r: { name: string }) => r.name),
      ['Альфа', 'Бета'],
    );
  });

  it('GET /rooms/1 — 200 и комната, GET /rooms/99 — 404 NOT_FOUND', async () => {
    const ok = await app.inject({ method: 'GET', url: '/rooms/1' });
    assert.deepEqual(ok.json(), { id: 1, name: 'Альфа', capacity: 4, equipment: ['tv'] });
    const missing = await app.inject({ method: 'GET', url: '/rooms/99' });
    assert.equal(missing.statusCode, 404);
    assert.equal(missing.json().error.code, 'NOT_FOUND');
  });
});

describe('POST', () => {
  it('создаёт комнату: 201, Location и тело', async () => {
    const res = await app.inject({ method: 'POST', url: '/rooms', payload: { name: 'Гамма', capacity: 12 } });
    assert.equal(res.statusCode, 201);
    assert.equal(res.headers['location'], '/rooms/3');
    assert.deepEqual(res.json(), { id: 3, name: 'Гамма', capacity: 12, equipment: [] });
  });

  it('занятое имя (в другом регистре) — 409 CONFLICT, комната не создаётся', async () => {
    const res = await app.inject({ method: 'POST', url: '/rooms', payload: { name: 'АЛЬФА', capacity: 2 } });
    assert.equal(res.statusCode, 409);
    assert.equal(res.json().error.code, 'CONFLICT');
    assert.equal((await app.inject({ method: 'GET', url: '/rooms' })).json().total, 2);
  });
});

describe('PATCH / PUT / DELETE', () => {
  it('PATCH с capacity: -5 — 400 VALIDATION, комната не меняется', async () => {
    const res = await app.inject({ method: 'PATCH', url: '/rooms/1', payload: { capacity: -5 } });
    assert.equal(res.statusCode, 400);
    assert.equal(res.json().error.code, 'VALIDATION');
    assert.equal((await app.inject({ method: 'GET', url: '/rooms/1' })).json().capacity, 4);
  });

  it('PATCH меняет только переданное поле', async () => {
    const res = await app.inject({ method: 'PATCH', url: '/rooms/1', payload: { capacity: 6 } });
    assert.deepEqual(res.json(), { id: 1, name: 'Альфа', capacity: 6, equipment: ['tv'] });
  });

  it('PUT заменяет комнату целиком', async () => {
    const res = await app.inject({ method: 'PUT', url: '/rooms/1', payload: { name: 'Альфа', capacity: 5 } });
    assert.equal(res.statusCode, 200);
    assert.deepEqual(res.json().equipment, []);
  });

  it('DELETE — 204, после него GET даёт 404', async () => {
    const res = await app.inject({ method: 'DELETE', url: '/rooms/1' });
    assert.equal(res.statusCode, 204);
    assert.equal((await app.inject({ method: 'GET', url: '/rooms/1' })).statusCode, 404);
  });
});
