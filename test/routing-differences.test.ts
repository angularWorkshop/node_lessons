import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../src/app.ts';
import { RoomStore } from '../src/rooms.ts';

let app: FastifyInstance;

beforeEach(() => {
  const store = new RoomStore();
  store.create({ name: 'Альфа', capacity: 4, equipment: [] });
  app = buildApp({ store });
});

afterEach(() => app.close());

describe('405 вместо 404 для неверного метода', () => {
  it('DELETE /rooms — 405 METHOD_NOT_ALLOWED и Allow: GET, HEAD, POST', async () => {
    const res = await app.inject({ method: 'DELETE', url: '/rooms' });
    assert.equal(res.statusCode, 405);
    assert.equal(res.headers['allow'], 'GET, HEAD, POST');
    assert.equal(res.json().error.code, 'METHOD_NOT_ALLOWED');
  });

  it('POST /rooms/1 — 405 и Allow: DELETE, GET, HEAD, PATCH, PUT', async () => {
    const res = await app.inject({ method: 'POST', url: '/rooms/1', payload: {} });
    assert.equal(res.statusCode, 405);
    assert.equal(res.headers['allow'], 'DELETE, GET, HEAD, PATCH, PUT');
  });

  it('неизвестный путь — 404 NOT_FOUND в формате { error }', async () => {
    for (const [method, url] of [['GET', '/nope'], ['POST', '/nope'], ['GET', '/rooms/1/extra']] as const) {
      const res = await app.inject({ method, url });
      assert.equal(res.statusCode, 404, `${method} ${url}`);
      assert.equal(res.json().error.code, 'NOT_FOUND', `${method} ${url}`);
    }
  });

  it('405 учитывает query-строку: PATCH /rooms?limit=1 — тоже 405', async () => {
    const res = await app.inject({ method: 'PATCH', url: '/rooms?limit=1', payload: {} });
    assert.equal(res.statusCode, 405);
  });
});

describe('завершающий слэш', () => {
  it('GET /rooms/ — тот же список, что GET /rooms (а не /rooms/:id с пустым id)', async () => {
    const res = await app.inject({ method: 'GET', url: '/rooms/' });
    assert.equal(res.statusCode, 200);
    assert.equal(res.json().total, 1);
  });

  it('GET /rooms/1/ — комната 1', async () => {
    const res = await app.inject({ method: 'GET', url: '/rooms/1/' });
    assert.equal(res.statusCode, 200);
    assert.equal(res.json().name, 'Альфа');
  });

  it('DELETE /rooms/ — 405 (это /rooms), комната не трогается', async () => {
    const res = await app.inject({ method: 'DELETE', url: '/rooms/' });
    assert.equal(res.statusCode, 405);
    assert.equal((await app.inject({ method: 'GET', url: '/rooms/1' })).statusCode, 200);
  });
});

describe('что Fastify делает сам', () => {
  it('HEAD /rooms — 200 без тела: HEAD-маршрут для GET создаётся автоматически', async () => {
    const res = await app.inject({ method: 'HEAD', url: '/rooms' });
    assert.equal(res.statusCode, 200);
    assert.equal(res.body, '');
  });

  it('битый percent-encoding в пути — 400 FST_ERR_BAD_URL ещё до обработчика', async () => {
    const res = await app.inject({ method: 'GET', url: '/rooms/%E0%A4%A' });
    assert.equal(res.statusCode, 400);
    assert.equal(res.json().code, 'FST_ERR_BAD_URL');
  });
});
