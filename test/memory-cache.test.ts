import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../src/app.ts';
import { TtlCache } from '../src/cache.ts';
import { createDb, type Db } from '../src/db.ts';
import { rooms } from '../src/schema.ts';

// Время стоит, пока тест не сдвинет now. TTL кэша — 30 секунд.
let now: number;
let db: Db;
let app: FastifyInstance;

beforeEach(async () => {
  now = Date.parse('2030-01-01T09:00:00.000Z');
  db = await createDb();
  await db.insert(rooms).values([
    { name: 'Альфа', capacity: 4 },
    { name: 'Бета', capacity: 8 },
  ]);
  app = buildApp(db, { cacheTtlMs: 30_000, now: () => now });
});

afterEach(async () => {
  await app.close();
  await db.$client.close();
});

const list = async (url = '/rooms') => {
  const res = await app.inject({ url });
  assert.equal(res.statusCode, 200, res.body);
  return { cache: res.headers['x-cache'], names: (res.json().items as Array<{ name: string }>).map((r) => r.name), body: res.json() };
};
/** Запись мимо API: кэш о ней не знает — так видно, отдаёт ли он сохранённое. */
const insertBehindTheCache = (name: string) => db.insert(rooms).values({ name, capacity: 2 });

describe('кэш GET /rooms', () => {
  it('первый запрос — MISS, повторный — HIT с тем же телом', async () => {
    const first = await list();
    const second = await list();
    assert.equal(first.cache, 'MISS');
    assert.equal(second.cache, 'HIT');
    assert.deepEqual(second.body, first.body);
  });

  it('HIT отдаёт сохранённый ответ, не спрашивая базу', async () => {
    await list();
    await insertBehindTheCache('Гамма');
    assert.deepEqual((await list()).names, ['Альфа', 'Бета']);
  });

  it('запись живёт ttlMs: за миллисекунду до — HIT, по истечении — MISS и свежие данные', async () => {
    await list();
    await insertBehindTheCache('Гамма');
    now += 29_999;
    assert.equal((await list()).cache, 'HIT');
    now += 1;
    const fresh = await list();
    assert.equal(fresh.cache, 'MISS');
    assert.deepEqual(fresh.names, ['Альфа', 'Бета', 'Гамма']);
  });

  it('разные query — разные записи кэша', async () => {
    await list('/rooms');
    const filtered = await list('/rooms?minCapacity=8');
    assert.equal(filtered.cache, 'MISS');
    assert.deepEqual(filtered.names, ['Бета']);
    assert.equal((await list('/rooms?minCapacity=8')).cache, 'HIT');
  });
});

describe('инвалидация', () => {
  it('POST /rooms сбрасывает кэш: новая комната видна сразу', async () => {
    await list();
    const res = await app.inject({ method: 'POST', url: '/rooms', payload: { name: 'Дельта', capacity: 6 } });
    assert.equal(res.statusCode, 201);
    const after = await list();
    assert.equal(after.cache, 'MISS');
    assert.deepEqual(after.names, ['Альфа', 'Бета', 'Дельта']);
  });

  it('PATCH и DELETE тоже сбрасывают кэш', async () => {
    await list();
    assert.equal((await app.inject({ method: 'PATCH', url: '/rooms/1', payload: { name: 'Альфа-2' } })).statusCode, 200);
    assert.deepEqual((await list()).names, ['Альфа-2', 'Бета']);
    assert.equal((await app.inject({ method: 'DELETE', url: '/rooms/2' })).statusCode, 204);
    assert.deepEqual((await list()).names, ['Альфа-2']);
  });

  it('неуспешная запись (409, 404) кэш не сбрасывает', async () => {
    await list();
    assert.equal((await app.inject({ method: 'POST', url: '/rooms', payload: { name: 'Альфа', capacity: 3 } })).statusCode, 409);
    assert.equal((await app.inject({ method: 'DELETE', url: '/rooms/99' })).statusCode, 404);
    assert.equal((await list()).cache, 'HIT');
  });
});

describe('TtlCache', () => {
  it('не больше maxEntries записей: вытесняется самая старая', () => {
    const cache = new TtlCache<number>({ ttlMs: 1000, maxEntries: 2, now: () => 0 });
    cache.set('a', 1);
    cache.set('b', 2);
    cache.set('c', 3);
    assert.equal(cache.size, 2);
    assert.equal(cache.get('a'), undefined);
    assert.equal(cache.get('b'), 2);
    assert.equal(cache.get('c'), 3);
  });
});
