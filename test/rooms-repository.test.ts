import { describe, it, before, beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../src/app.ts';
import { createDb, type Db } from '../src/db.ts';
import { AppError } from '../src/errors.ts';
import { RoomsRepository } from '../src/rooms.repository.ts';

// Одна база на файл, между тестами — TRUNCATE: это в разы быстрее свежей PGlite на каждый тест.
let db: Db;
let repo: RoomsRepository;
before(async () => {
  db = await createDb();
  repo = new RoomsRepository(db);
});
beforeEach(async () => {
  await db.exec('TRUNCATE rooms RESTART IDENTITY CASCADE');
});
after(async () => {
  await db.close();
});

describe('RoomsRepository', () => {
  it('create возвращает созданную комнату с id', async () => {
    assert.deepEqual(await repo.create({ name: 'Альфа', capacity: 4 }), { id: 1, name: 'Альфа', capacity: 4 });
    assert.deepEqual(await repo.create({ name: 'Бета', capacity: 8 }), { id: 2, name: 'Бета', capacity: 8 });
  });

  it('create с занятым именем — AppError 409 CONFLICT, а не ошибка Postgres', async () => {
    await repo.create({ name: 'Альфа', capacity: 4 });
    const err = await repo.create({ name: 'Альфа', capacity: 6 }).then(
      () => assert.fail('ожидалась ошибка'),
      (e: unknown) => e,
    );
    assert.ok(err instanceof AppError, `ожидалась AppError, а пришла ${String(err)}`);
    assert.equal(err.status, 409);
    assert.equal(err.code, 'CONFLICT');
  });

  it('findById: есть — комната, нет — null', async () => {
    await repo.create({ name: 'Альфа', capacity: 4 });
    assert.deepEqual(await repo.findById(1), { id: 1, name: 'Альфа', capacity: 4 });
    assert.equal(await repo.findById(99), null);
  });

  it('list: фильтры, сортировка и конверт страницы', async () => {
    for (const [name, capacity] of [['Альфа', 4], ['Бета', 8], ['Гамма', 12], ['Альфа-2', 10]] as const) {
      await repo.create({ name, capacity });
    }
    const page = await repo.list({ q: 'альфа', sort: '-capacity', limit: 1, offset: 0 });
    assert.deepEqual(page, { items: [{ id: 4, name: 'Альфа-2', capacity: 10 }], total: 2, limit: 1, offset: 0 });
    assert.equal((await repo.list({ minCapacity: 8, limit: 20, offset: 0 })).total, 3);
  });

  it('delete: true, если удалили, false — если комнаты не было', async () => {
    await repo.create({ name: 'Альфа', capacity: 4 });
    assert.equal(await repo.delete(1), true);
    assert.equal(await repo.delete(1), false);
    assert.equal(await repo.findById(1), null);
  });
});

describe('приложение поверх репозитория', () => {
  let app: FastifyInstance;
  before(() => {
    app = buildApp(db);
  });
  after(async () => {
    await app.close();
  });

  it('HTTP-контракт не изменился: 201, 409, 200, 204, 404', async () => {
    const payload = { name: 'Альфа', capacity: 4 };
    const created = await app.inject({ method: 'POST', url: '/rooms', payload });
    assert.equal(created.statusCode, 201);
    assert.equal(created.headers.location, '/rooms/1');
    const dup = await app.inject({ method: 'POST', url: '/rooms', payload });
    assert.equal(dup.statusCode, 409);
    assert.equal(dup.json().error.code, 'CONFLICT');
    assert.deepEqual((await app.inject({ method: 'GET', url: '/rooms/1' })).json(), { id: 1, ...payload });
    assert.equal((await app.inject({ method: 'GET', url: '/rooms?q=аль' })).json().total, 1);
    assert.equal((await app.inject({ method: 'DELETE', url: '/rooms/1' })).statusCode, 204);
    assert.equal((await app.inject({ method: 'GET', url: '/rooms/1' })).statusCode, 404);
  });

  it('в src/app.ts не осталось SQL: обработчики зовут только репозиторий', async () => {
    const source = await readFile(new URL('../src/app.ts', import.meta.url), 'utf8');
    const found = source.match(/\b(SELECT|INSERT|UPDATE|DELETE)\b|\.query\s*\(|\.exec\s*\(/);
    assert.ok(!found, `в app.ts есть SQL: «${found?.[0]}»`);
  });
});
