import { describe, it, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import type { FastifyInstance } from 'fastify';
import * as appModule from '../src/app.ts';
import { createDb } from '../src/db.ts';
import { conflict } from '../src/errors.ts';
import { RoomsRepository } from '../src/rooms.repository.ts';
import type { NewRoom, Room, RoomsQuery } from '../src/rooms.ts';

type Repo = Pick<RoomsRepository, 'list' | 'findById' | 'create' | 'delete'>;

// В этом упражнении buildApp получает зависимости объектом: buildApp({ roomsRepo }).
// Тип описан здесь, чтобы тесты компилировались и на стартовом коде, где buildApp ещё принимает db.
const buildApp = appModule.buildApp as unknown as (deps: { roomsRepo: Repo }, options?: { logger?: boolean }) => FastifyInstance;

/** Подделка репозитория в памяти: без базы, мгновенная, и запоминает, как её вызывали. */
function fakeRepo(overrides: Partial<Repo> = {}) {
  const calls: Array<[string, unknown]> = [];
  const rooms: Room[] = [{ id: 1, name: 'Фейк', capacity: 3 }];
  const repo: Repo = {
    async list(query: RoomsQuery) {
      calls.push(['list', { ...query }]); // query от Fastify — объект без прототипа
      return { items: rooms, total: rooms.length, limit: query.limit, offset: query.offset };
    },
    async findById(id: number) {
      calls.push(['findById', id]);
      return rooms.find((r) => r.id === id) ?? null;
    },
    async create(input: NewRoom) {
      calls.push(['create', input]);
      return { id: 2, ...input };
    },
    async delete(id: number) {
      calls.push(['delete', id]);
      return id === 1;
    },
    ...overrides,
  };
  return { repo, calls };
}

let app: FastifyInstance | undefined;
afterEach(async () => {
  await app?.close();
  app = undefined;
});

describe('buildApp({ roomsRepo }) с подделкой', () => {
  it('GET /rooms отдаёт то, что вернул репозиторий; query уже разобран схемой', async () => {
    const { repo, calls } = fakeRepo();
    app = buildApp({ roomsRepo: repo });
    const res = await app.inject({ method: 'GET', url: '/rooms?q=фе&minCapacity=2' });
    assert.equal(res.statusCode, 200);
    assert.deepEqual(res.json(), { items: [{ id: 1, name: 'Фейк', capacity: 3 }], total: 1, limit: 20, offset: 0 });
    assert.deepEqual(calls, [['list', { q: 'фе', minCapacity: 2, limit: 20, offset: 0 }]]);
  });

  it('GET /rooms/:id: репозиторий вернул null → 404, нашёл → 200', async () => {
    const { repo } = fakeRepo();
    app = buildApp({ roomsRepo: repo });
    const missing = await app.inject({ method: 'GET', url: '/rooms/7' });
    assert.equal(missing.statusCode, 404);
    assert.equal(missing.json().error.code, 'NOT_FOUND');
    assert.equal((await app.inject({ method: 'GET', url: '/rooms/1' })).statusCode, 200);
  });

  it('POST /rooms передаёт тело в create и отвечает 201 с Location', async () => {
    const { repo, calls } = fakeRepo();
    app = buildApp({ roomsRepo: repo });
    const res = await app.inject({ method: 'POST', url: '/rooms', payload: { name: 'Новая', capacity: 5 } });
    assert.equal(res.statusCode, 201);
    assert.equal(res.headers.location, '/rooms/2');
    assert.deepEqual(calls, [['create', { name: 'Новая', capacity: 5 }]]);
  });

  it('create бросает конфликт → 409 в едином формате ошибок', async () => {
    const { repo } = fakeRepo({
      async create() {
        throw conflict('Room "Фейк" already exists');
      },
    });
    app = buildApp({ roomsRepo: repo });
    const res = await app.inject({ method: 'POST', url: '/rooms', payload: { name: 'Фейк', capacity: 5 } });
    assert.equal(res.statusCode, 409);
    assert.equal(res.json().error.code, 'CONFLICT');
  });

  it('репозиторий упал с обычной ошибкой → 500 INTERNAL, текст ошибки наружу не уходит', async () => {
    const { repo } = fakeRepo({
      async list() {
        throw new Error('connection to db lost: password=secret');
      },
    });
    app = buildApp({ roomsRepo: repo });
    const res = await app.inject({ method: 'GET', url: '/rooms' });
    assert.equal(res.statusCode, 500);
    assert.equal(res.json().error.code, 'INTERNAL');
    assert.ok(!res.body.includes('secret'));
  });

  it('DELETE /rooms/:id: true → 204, false → 404', async () => {
    const { repo } = fakeRepo();
    app = buildApp({ roomsRepo: repo });
    assert.equal((await app.inject({ method: 'DELETE', url: '/rooms/1' })).statusCode, 204);
    assert.equal((await app.inject({ method: 'DELETE', url: '/rooms/5' })).statusCode, 404);
  });
});

describe('buildApp({ roomsRepo }) с настоящим репозиторием', () => {
  it('тот же buildApp работает с RoomsRepository поверх PGlite', async () => {
    const db = await createDb();
    try {
      app = buildApp({ roomsRepo: new RoomsRepository(db) });
      const created = await app.inject({ method: 'POST', url: '/rooms', payload: { name: 'Альфа', capacity: 4 } });
      assert.equal(created.statusCode, 201);
      assert.deepEqual((await app.inject({ method: 'GET', url: '/rooms' })).json().items, [{ id: 1, name: 'Альфа', capacity: 4 }]);
    } finally {
      await app?.close();
      app = undefined;
      await db.close();
    }
  });
});
