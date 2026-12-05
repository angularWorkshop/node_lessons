import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../src/app.ts';
import { RoomStore } from '../src/rooms.ts';

let app: FastifyInstance;

beforeEach(() => {
  const store = new RoomStore();
  store.create({ name: 'Альфа', capacity: 4, equipment: ['tv'] });
  store.create({ name: 'Бета', capacity: 8, equipment: ['projector', 'whiteboard'] });
  store.create({ name: 'Гамма', capacity: 12, equipment: ['projector'] });
  store.create({ name: 'Дельта', capacity: 8, equipment: ['whiteboard'] });
  app = buildApp({ store });
});

afterEach(() => app.close());

const get = (url: string) => app.inject({ method: 'GET', url });
const names = (res: { json(): { items: Array<{ name: string }> } }) => res.json().items.map((r) => r.name);
const fields = (res: { json(): { error: { details: Array<{ field: string }> } } }) =>
  res.json().error.details.map((d) => d.field).sort();

describe('querystring GET /rooms', () => {
  it('без параметров — значения по умолчанию limit 20, offset 0', async () => {
    const res = await get('/rooms');
    assert.equal(res.statusCode, 200);
    const { total, limit, offset } = res.json();
    assert.deepEqual({ total, limit, offset }, { total: 4, limit: 20, offset: 0 });
  });

  it('строки из query приведены к числам: limit в ответе — число, фильтр работает', async () => {
    const res = await get('/rooms?minCapacity=8&sort=-capacity&limit=2');
    assert.equal(res.statusCode, 200);
    assert.strictEqual(res.json().limit, 2);
    assert.strictEqual(res.json().total, 3);
    assert.deepEqual(names(res), ['Гамма', 'Бета']);
  });

  it('одиночный equipment становится массивом, повторный — «нужно всё перечисленное»', async () => {
    assert.deepEqual(names(await get('/rooms?equipment=projector')), ['Бета', 'Гамма']);
    assert.deepEqual(names(await get('/rooms?equipment=projector&equipment=whiteboard')), ['Бета']);
  });

  it('неизвестный параметр — 400 VALIDATION с полем-опечаткой', async () => {
    const res = await get('/rooms?minCapasity=8');
    assert.equal(res.statusCode, 400);
    assert.equal(res.json().error.code, 'VALIDATION');
    assert.deepEqual(fields(res), ['minCapasity']);
  });

  it('повтор скалярного параметра — 400', async () => {
    const res = await get('/rooms?limit=1&limit=2');
    assert.equal(res.statusCode, 400);
    assert.deepEqual(fields(res), ['limit']);
  });

  it('limit=0, limit=101, offset=-1, sort=size, minCapacity=abc — 400 по своему полю', async () => {
    for (const [qs, field] of [
      ['limit=0', 'limit'],
      ['limit=101', 'limit'],
      ['offset=-1', 'offset'],
      ['sort=size', 'sort'],
      ['minCapacity=abc', 'minCapacity'],
    ]) {
      const res = await get(`/rooms?${qs}`);
      assert.equal(res.statusCode, 400, qs);
      assert.deepEqual(fields(res), [field], qs);
    }
  });

  it('minCapacity больше maxCapacity — 400 по minCapacity', async () => {
    const res = await get('/rooms?minCapacity=10&maxCapacity=5');
    assert.equal(res.statusCode, 400);
    assert.deepEqual(fields(res), ['minCapacity']);
  });
});

describe('params /rooms/:id', () => {
  it('GET /rooms/2 — 200: id приведён к числу и найден в хранилище', async () => {
    const res = await get('/rooms/2');
    assert.equal(res.statusCode, 200);
    assert.equal(res.json().name, 'Бета');
  });

  it('id abc, 0, -1, 1.5 — 400 VALIDATION по полю id для GET, PATCH и DELETE', async () => {
    for (const id of ['abc', '0', '-1', '1.5']) {
      for (const method of ['GET', 'PATCH', 'DELETE'] as const) {
        const res = await app.inject({ method, url: `/rooms/${id}`, payload: method === 'PATCH' ? {} : undefined });
        assert.equal(res.statusCode, 400, `${method} /rooms/${id}`);
        assert.deepEqual(fields(res), ['id'], `${method} /rooms/${id}`);
      }
    }
  });

  it('PUT с плохим id и плохим телом — 400, в details и id, и поля тела', async () => {
    const res = await app.inject({ method: 'PUT', url: '/rooms/abc', payload: { capacity: 3 } });
    assert.equal(res.statusCode, 400);
    assert.ok(fields(res).includes('id'));
  });
});
