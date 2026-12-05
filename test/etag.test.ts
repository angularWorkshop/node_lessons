import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../src/app.ts';
import { createDb, type Db } from '../src/db.ts';
import { rooms } from '../src/schema.ts';

let db: Db;
let app: FastifyInstance;

beforeEach(async () => {
  db = await createDb();
  await db.insert(rooms).values([
    { name: 'Альфа', capacity: 4 },
    { name: 'Бета', capacity: 8 },
  ]);
  app = buildApp(db, { now: () => 0 });
});

afterEach(async () => {
  await app.close();
  await db.$client.close();
});

const get = (url: string, ifNoneMatch?: string) =>
  app.inject({ url, headers: ifNoneMatch === undefined ? {} : { 'if-none-match': ifNoneMatch } });
const etagOf = async (url: string) => {
  const res = await get(url);
  assert.equal(res.statusCode, 200);
  return String(res.headers.etag);
};

describe('ETag', () => {
  it('GET /rooms/1 — ETag в кавычках и Cache-Control: private, no-cache', async () => {
    const res = await get('/rooms/1');
    assert.equal(res.statusCode, 200);
    assert.match(String(res.headers.etag), /^"[^"]+"$/);
    assert.equal(res.headers['cache-control'], 'private, no-cache');
  });

  it('то же содержимое — тот же ETag, другое — другой', async () => {
    assert.equal(await etagOf('/rooms/1'), await etagOf('/rooms/1'));
    assert.notEqual(await etagOf('/rooms/1'), await etagOf('/rooms/2'));
  });

  it('ошибки и создание не получают ETag', async () => {
    const missing = await get('/rooms/99');
    assert.equal(missing.statusCode, 404);
    assert.equal(missing.headers.etag, undefined);
    const created = await app.inject({ method: 'POST', url: '/rooms', payload: { name: 'Гамма', capacity: 6 } });
    assert.equal(created.statusCode, 201);
    assert.equal(created.headers.etag, undefined);
  });
});

describe('If-None-Match', () => {
  it('совпал — 304 без тела, ETag в ответе есть', async () => {
    const etag = await etagOf('/rooms/1');
    const res = await get('/rooms/1', etag);
    assert.equal(res.statusCode, 304);
    assert.equal(res.body, '');
    assert.equal(res.headers.etag, etag);
  });

  it('не совпал — 200 с полным телом', async () => {
    const res = await get('/rooms/1', '"something-else"');
    assert.equal(res.statusCode, 200);
    assert.equal(res.json().name, 'Альфа');
  });

  it('после PATCH старый ETag не подходит: 200 и новое тело', async () => {
    const old = await etagOf('/rooms/1');
    await app.inject({ method: 'PATCH', url: '/rooms/1', payload: { capacity: 5 } });
    const res = await get('/rooms/1', old);
    assert.equal(res.statusCode, 200);
    assert.equal(res.json().capacity, 5);
    assert.notEqual(res.headers.etag, old);
  });

  it('список тегов и слабый W/ — сравнение по значению', async () => {
    const etag = await etagOf('/rooms/1');
    assert.equal((await get('/rooms/1', `"old-1", ${etag}, "old-2"`)).statusCode, 304);
    assert.equal((await get('/rooms/1', `W/${etag}`)).statusCode, 304);
  });

  it('If-None-Match: * — 304 для существующего ресурса', async () => {
    assert.equal((await get('/rooms/1', '*')).statusCode, 304);
  });

  it('работает и для списка из кэша: HIT тоже отвечает 304', async () => {
    const etag = await etagOf('/rooms');
    const res = await get('/rooms', etag);
    assert.equal(res.headers['x-cache'], 'HIT');
    assert.equal(res.statusCode, 304);
    await app.inject({ method: 'POST', url: '/rooms', payload: { name: 'Гамма', capacity: 6 } });
    assert.equal((await get('/rooms', etag)).statusCode, 200);
  });
});
