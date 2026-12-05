import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../src/app.ts';
import { RoomStore } from '../src/rooms.ts';

let app: FastifyInstance;

beforeEach(() => {
  const store = new RoomStore();
  store.create({ name: 'Альфа', capacity: 4, equipment: ['tv'] });
  app = buildApp({ store });
});

afterEach(() => app.close());

const post = (payload: unknown) => app.inject({ method: 'POST', url: '/rooms', payload: payload as object });
const fields = (res: { json(): { error: { details: Array<{ field: string }> } } }) =>
  res.json().error.details.map((d) => d.field).sort();

describe('POST /rooms по схеме', () => {
  it('корректное тело — 201, имя обрезано, equipment по умолчанию [] и без повторов', async () => {
    const a = await post({ name: '  Бета  ', capacity: 8 });
    assert.equal(a.statusCode, 201);
    assert.deepEqual(a.json(), { id: 2, name: 'Бета', capacity: 8, equipment: [] });
    const b = await post({ name: 'Гамма', capacity: 8, equipment: ['tv', 'tv', 'board'] });
    assert.deepEqual(b.json().equipment, ['tv', 'board']);
  });

  it('несколько ошибок сразу — 400 VALIDATION, в details все поля', async () => {
    const res = await post({ capacity: 0 });
    assert.equal(res.statusCode, 400);
    assert.equal(res.json().error.code, 'VALIDATION');
    assert.deepEqual(fields(res), ['capacity', 'name']);
  });

  it('обязательное поле — { field: "name", message: "is required" }', async () => {
    const res = await post({ capacity: 3 });
    assert.deepEqual(res.json().error.details, [{ field: 'name', message: 'is required' }]);
  });

  it('лишнее поле — 400 с { field: "id", message: "unknown field" }, а не молчаливое удаление', async () => {
    const res = await post({ id: 5, name: 'Бета', capacity: 8 });
    assert.equal(res.statusCode, 400);
    assert.deepEqual(res.json().error.details, [{ field: 'id', message: 'unknown field' }]);
    assert.equal((await app.inject({ method: 'GET', url: '/rooms' })).json().total, 1);
  });

  it('имя из пробелов, длиннее 100 символов — 400 по полю name', async () => {
    assert.deepEqual(fields(await post({ name: '   ', capacity: 3 })), ['name']);
    assert.deepEqual(fields(await post({ name: 'x'.repeat(101), capacity: 3 })), ['name']);
  });

  it('capacity: 1.5, 1001 и "много" — 400 по полю capacity', async () => {
    for (const capacity of [1.5, 1001, 'много']) {
      const res = await post({ name: 'Бета', capacity });
      assert.equal(res.statusCode, 400, `capacity: ${JSON.stringify(capacity)}`);
      assert.deepEqual(fields(res), ['capacity']);
    }
  });

  it('equipment-объект, пустая строка или больше 20 элементов — 400', async () => {
    assert.equal((await post({ name: 'Бета', capacity: 3, equipment: { tv: true } })).statusCode, 400);
    assert.deepEqual(fields(await post({ name: 'Бета', capacity: 3, equipment: ['tv', ''] })), ['equipment.1']);
    const many = Array.from({ length: 21 }, (_, i) => `item-${i}`);
    assert.equal((await post({ name: 'Бета', capacity: 3, equipment: many })).statusCode, 400);
  });

  it('тело не объект — 400 VALIDATION с полем (body)', async () => {
    const res = await post([1, 2]);
    assert.equal(res.statusCode, 400);
    assert.deepEqual(fields(res), ['(body)']);
  });
});

describe('PUT и PATCH по схеме', () => {
  it('PUT без name — 400, PUT целиком — 200 и equipment становится []', async () => {
    const bad = await app.inject({ method: 'PUT', url: '/rooms/1', payload: { capacity: 6 } });
    assert.equal(bad.statusCode, 400);
    assert.deepEqual(fields(bad), ['name']);
    const ok = await app.inject({ method: 'PUT', url: '/rooms/1', payload: { name: 'Альфа', capacity: 6 } });
    assert.deepEqual(ok.json(), { id: 1, name: 'Альфа', capacity: 6, equipment: [] });
  });

  it('PATCH {} — 200 без изменений, PATCH с неверным полем — 400 и комната не меняется', async () => {
    const empty = await app.inject({ method: 'PATCH', url: '/rooms/1', payload: {} });
    assert.equal(empty.statusCode, 200);
    assert.deepEqual(empty.json(), { id: 1, name: 'Альфа', capacity: 4, equipment: ['tv'] });
    const bad = await app.inject({ method: 'PATCH', url: '/rooms/1', payload: { capacity: -5, color: 'red' } });
    assert.equal(bad.statusCode, 400);
    assert.deepEqual(fields(bad), ['capacity', 'color']);
    assert.equal((await app.inject({ method: 'GET', url: '/rooms/1' })).json().capacity, 4);
  });
});
