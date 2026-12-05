import { describe, it, before, beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../src/app.ts';
import { createDb, type Db } from '../src/db.ts';
import { createRepos } from '../src/repos.ts';

// Одна база на файл, между тестами — TRUNCATE.
let db: Db;
let app: FastifyInstance;
before(async () => {
  db = await createDb();
  app = buildApp(createRepos(db));
});
beforeEach(async () => {
  await db.exec(`
    TRUNCATE bookings, rooms, users RESTART IDENTITY CASCADE;
    INSERT INTO users (email, role) VALUES ('admin@example.com', 'admin'), ('anna@example.com', 'user'), ('boris@example.com', 'user');
    INSERT INTO rooms (name, capacity) VALUES ('Альфа', 6), ('Бета', 10);
  `);
});
after(async () => {
  await app.close();
  await db.close();
});

const slot = (from: string, to: string, extra: object = {}) => ({
  roomId: 1,
  userId: 2,
  title: 'Планёрка',
  startsAt: `2026-12-07T${from}:00.000Z`,
  endsAt: `2026-12-07T${to}:00.000Z`,
  ...extra,
});
const book = (payload: object) => app.inject({ method: 'POST', url: '/bookings', payload });
const bookingsCount = async () =>
  (await db.query<{ n: number }>('SELECT count(*)::int AS n FROM bookings')).rows[0]!.n;

describe('POST /bookings: по одному', () => {
  it('свободное время → 201 и бронь в camelCase', async () => {
    const res = await book(slot('09:00', '10:00'));
    assert.equal(res.statusCode, 201);
    assert.deepEqual(res.json(), {
      id: 1,
      roomId: 1,
      userId: 2,
      title: 'Планёрка',
      startsAt: '2026-12-07T09:00:00.000Z',
      endsAt: '2026-12-07T10:00:00.000Z',
    });
  });

  it('несуществующая комната → 404, конец раньше начала → 400', async () => {
    assert.equal((await book(slot('09:00', '10:00', { roomId: 99 }))).statusCode, 404);
    const bad = await book(slot('10:00', '09:00'));
    assert.equal(bad.statusCode, 400);
    assert.equal(bad.json().error.code, 'VALIDATION');
  });

  it('автор брони: userId в ответе, чужой id → 404, без userId → 400, в базе — внешний ключ', async () => {
    const res = await book(slot('09:00', '10:00', { userId: 3 }));
    assert.equal(res.statusCode, 201);
    assert.equal(res.json().userId, 3);
    const ghost = await book(slot('11:00', '12:00', { userId: 99 }));
    assert.equal(ghost.statusCode, 404);
    assert.equal(ghost.json().error.code, 'NOT_FOUND');
    const anonymous: Record<string, unknown> = slot('11:00', '12:00');
    delete anonymous.userId;
    assert.equal((await book(anonymous)).statusCode, 400);
    await assert.rejects(
      db.query(
        "INSERT INTO bookings (room_id, user_id, title, starts_at, ends_at) VALUES (1, 99, 'Мимо API', '2026-12-07T13:00:00Z', '2026-12-07T14:00:00Z')",
      ),
      (err: { code?: string }) => err.code === '23503',
    );
  });

  it('пересечение в той же комнате → 409 BOOKING_OVERLAP', async () => {
    await book(slot('09:00', '10:00'));
    const res = await book(slot('09:30', '11:00'));
    assert.equal(res.statusCode, 409);
    assert.equal(res.json().error.code, 'BOOKING_OVERLAP');
  });

  it('встык и в другой комнате — можно', async () => {
    await book(slot('09:00', '10:00'));
    assert.equal((await book(slot('10:00', '11:00'))).statusCode, 201);
    assert.equal((await book(slot('09:00', '10:00', { roomId: 2 }))).statusCode, 201);
  });
});

// Через inject() запросы проходят разбор и валидацию по очереди, и окно гонки слишком мало,
// чтобы попадать в него стабильно. Поэтому одновременность проверяем на уровне репозитория:
// Promise.all запускает create «в одну и ту же миллисекунду», как два запроса на живом сервере.
describe('BookingsRepository.create: одновременно', () => {
  const input = (from: string, to: string, roomId = 1) => ({
    roomId,
    userId: 2,
    title: 'Планёрка',
    startsAt: new Date(`2026-12-07T${from}:00.000Z`),
    endsAt: new Date(`2026-12-07T${to}:00.000Z`),
  });
  const codes = (results: PromiseSettledResult<unknown>[]) =>
    results.map((r) => (r.status === 'fulfilled' ? 'ok' : String((r.reason as { code?: string }).code)));

  it('два одновременных create на пересекающееся время → один успешен, второй — BOOKING_OVERLAP', async () => {
    const { bookingsRepo } = createRepos(db);
    const results = await Promise.allSettled([
      bookingsRepo.create(input('09:00', '10:00')),
      bookingsRepo.create(input('09:30', '10:30')),
    ]);
    assert.deepEqual(codes(results).sort(), ['BOOKING_OVERLAP', 'ok']);
    assert.equal(await bookingsCount(), 1);
  });

  it('пять одновременных create на одно время → в базе ровно одна бронь', async () => {
    const { bookingsRepo } = createRepos(db);
    const results = await Promise.allSettled(Array.from({ length: 5 }, () => bookingsRepo.create(input('14:00', '15:00'))));
    assert.equal(codes(results).filter((c) => c === 'ok').length, 1);
    assert.equal(codes(results).filter((c) => c === 'BOOKING_OVERLAP').length, 4);
    assert.equal(await bookingsCount(), 1);
  });

  it('одновременные брони на разное время и в разных комнатах — все успешны', async () => {
    const { bookingsRepo } = createRepos(db);
    const results = await Promise.allSettled([
      bookingsRepo.create(input('09:00', '10:00')),
      bookingsRepo.create(input('10:00', '11:00')),
      bookingsRepo.create(input('09:00', '10:00', 2)),
    ]);
    assert.deepEqual(codes(results), ['ok', 'ok', 'ok']);
  });
});
