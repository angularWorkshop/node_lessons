import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { FastifyInstance } from 'fastify';
import { buildTestApp, createRoom, makeRoom } from '../spec/helpers.ts';

describe('buildTestApp', () => {
  it('без опций — приложение с пустым хранилищем, порт не слушает', async (t) => {
    const app = buildTestApp(t);
    const res = await app.inject({ method: 'GET', url: '/rooms' });
    assert.equal(res.json().total, 0);
    assert.equal(app.server.listening, false);
  });

  it('{ rooms } — комнаты уже в хранилище с id 1, 2, …', async (t) => {
    const app = buildTestApp(t, { rooms: [makeRoom({ name: 'Альфа' }), makeRoom({ name: 'Бета', capacity: 8 })] });
    const res = await app.inject({ method: 'GET', url: '/rooms' });
    assert.deepEqual(
      res.json().items.map((r: { id: number; name: string }) => [r.id, r.name]),
      [
        [1, 'Альфа'],
        [2, 'Бета'],
      ],
    );
  });

  it('приложение закрывается само после теста, а до первого запроса в него можно добавить маршрут', async (t) => {
    let inner: FastifyInstance | undefined;
    await t.test('вложенный тест', async (t2) => {
      inner = buildTestApp(t2);
      inner.get('/ping', async () => 'pong');
      assert.equal((await inner.inject({ method: 'GET', url: '/ping' })).body, 'pong');
    });
    assert.ok(inner);
    await assert.rejects(async () => {
      await inner!.inject({ method: 'GET', url: '/rooms' });
    }, 'после теста приложение должно быть закрыто');
  });

  it('два приложения не делят хранилище', async (t) => {
    const a = buildTestApp(t);
    const b = buildTestApp(t, { rooms: [makeRoom()] });
    await createRoom(a);
    await createRoom(a);
    assert.equal((await a.inject({ method: 'GET', url: '/rooms' })).json().total, 2);
    assert.equal((await b.inject({ method: 'GET', url: '/rooms' })).json().total, 1);
  });
});

describe('фикстуры', () => {
  it('makeRoom — валидные данные с уникальными именами, overrides применяются', async (t) => {
    const a = makeRoom();
    const b = makeRoom();
    assert.notEqual(a.name, b.name);
    assert.deepEqual(makeRoom({ capacity: 12, equipment: ['tv'] }).equipment, ['tv']);
    assert.equal(makeRoom({ capacity: 12 }).capacity, 12);
    const app = buildTestApp(t);
    for (const room of [a, b]) {
      assert.equal((await app.inject({ method: 'POST', url: '/rooms', payload: room })).statusCode, 201);
    }
  });

  it('createRoom — созданная комната с id; если API ответил не 201, падает AssertionError с телом ответа', async (t) => {
    const app = buildTestApp(t);
    const room = await createRoom(app, { name: 'Гамма', capacity: 6 });
    assert.deepEqual(room, { id: 1, name: 'Гамма', capacity: 6, equipment: [] });
    await assert.rejects(createRoom(app, { capacity: 0 }), (err: Error) => {
      assert.equal(err.name, 'AssertionError');
      assert.match(err.message, /VALIDATION/);
      return true;
    });
  });
});
