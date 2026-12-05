import { describe, it, before, beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../src/app.ts';
import { createDb, type Db } from '../src/db.ts';
import { AppError } from '../src/errors.ts';
import { createRepos } from '../src/repos.ts';

let db: Db;
let app: FastifyInstance;
let repo: ReturnType<typeof createRepos>['roomsRepo'];
before(async () => {
  db = await createDb();
  const repos = createRepos(db);
  repo = repos.roomsRepo;
  app = buildApp(repos);
});
beforeEach(async () => {
  await db.exec('TRUNCATE booking_attendees, bookings, rooms RESTART IDENTITY CASCADE');
});
after(async () => {
  await app.close();
  await db.close();
});

const seed = async () => {
  for (const [name, capacity] of [
    ['Бета', 8],
    ['Альфа', 4],
    ['Гамма', 8],
    ['Zoom 100%', 12],
    ['Open_Space', 30],
  ] as const) {
    await repo.create({ name, capacity });
  }
};
const page = (query: Partial<Parameters<typeof repo.list>[0]>) => repo.list({ limit: 20, offset: 0, ...query });
const names = (p: { items: Array<{ name: string }> }) => p.items.map((r) => r.name);

describe('RoomsRepository на Drizzle', () => {
  it('create, findById и delete', async () => {
    assert.deepEqual(await repo.create({ name: 'Альфа', capacity: 4 }), { id: 1, name: 'Альфа', capacity: 4 });
    assert.deepEqual(await repo.findById(1), { id: 1, name: 'Альфа', capacity: 4 });
    assert.equal(await repo.findById(2), null);
    assert.equal(await repo.delete(1), true);
    assert.equal(await repo.delete(1), false);
  });

  it('create с занятым именем — AppError 409 CONFLICT', async () => {
    await repo.create({ name: 'Альфа', capacity: 4 });
    const err = await repo.create({ name: 'Альфа', capacity: 6 }).then(
      () => assert.fail('ожидалась ошибка'),
      (e: unknown) => e,
    );
    assert.ok(err instanceof AppError, `ожидалась AppError, а пришла ${String(err)}`);
    assert.equal(err.status, 409);
  });

  it('list: q без учёта регистра, % и _ буквально, инъекция — просто текст', async () => {
    await seed();
    assert.deepEqual(names(await page({ q: 'аль' })), ['Альфа']);
    assert.deepEqual(names(await page({ q: '%' })), ['Zoom 100%']);
    assert.deepEqual(names(await page({ q: '_' })), ['Open_Space']);
    assert.equal((await page({ q: "' OR 1=1 --" })).total, 0);
  });

  it('list: minCapacity, sort с id при равенстве, total до limit/offset', async () => {
    await seed();
    const p = await page({ minCapacity: 8, sort: '-capacity', limit: 2, offset: 1 });
    assert.deepEqual(names(p), ['Zoom 100%', 'Бета']);
    assert.equal(p.total, 4);
    assert.deepEqual(names(await page({ sort: 'capacity' })), ['Альфа', 'Бета', 'Гамма', 'Zoom 100%', 'Open_Space']);
  });

  it('list: неизвестный sort (в том числе constructor) — 400 VALIDATION', async () => {
    for (const sort of ['price', 'constructor', 'name; DROP TABLE rooms']) {
      const err = await page({ sort }).then(
        () => assert.fail(`sort=${sort} должен дать ошибку`),
        (e: unknown) => e,
      );
      assert.ok(err instanceof AppError && err.status === 400, `sort=${sort}: ожидалась AppError 400`);
    }
  });

  it('HTTP работает поверх нового репозитория', async () => {
    await seed();
    const res = await app.inject({ method: 'GET', url: '/rooms?sort=-capacity&limit=2' });
    assert.equal(res.statusCode, 200);
    assert.deepEqual(res.json(), {
      items: [
        { id: 5, name: 'Open_Space', capacity: 30 },
        { id: 4, name: 'Zoom 100%', capacity: 12 },
      ],
      total: 5,
      limit: 2,
      offset: 0,
    });
    assert.equal((await app.inject({ method: 'POST', url: '/rooms', payload: { name: 'Бета', capacity: 3 } })).statusCode, 409);
  });

  it('в src/rooms.repository.ts нет сырого SQL: ни db.query, ни SELECT/INSERT/DELETE', async () => {
    const source = await readFile(new URL('../src/rooms.repository.ts', import.meta.url), 'utf8');
    const found = source.match(/\b(SELECT|INSERT|UPDATE|DELETE)\b|\.query\s*\(|\.exec\s*\(/);
    assert.ok(!found, `в репозитории остался сырой SQL: «${found?.[0]}»`);
  });
});
