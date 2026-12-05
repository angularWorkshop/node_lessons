import { describe, it, before, beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../src/app.ts';
import { createDb, type Db } from '../src/db.ts';
import { pgCode } from '../src/errors.ts';
import { createRepos } from '../src/repos.ts';

let db: Db;
let app: FastifyInstance;
before(async () => {
  db = await createDb();
  app = buildApp(createRepos(db));
});
beforeEach(async () => {
  // Две комнаты и бронь №1: комната 1, 09:00–10:00.
  await db.exec(`
    TRUNCATE bookings, rooms, users RESTART IDENTITY CASCADE;
    INSERT INTO users (email, role) VALUES ('admin@example.com', 'admin'), ('anna@example.com', 'user'), ('boris@example.com', 'user');
    INSERT INTO rooms (name, capacity) VALUES ('Альфа', 6), ('Бета', 10);
    INSERT INTO bookings (room_id, user_id, title, starts_at, ends_at)
      VALUES (1, 2, 'Планёрка', '2026-12-07T09:00:00Z', '2026-12-07T10:00:00Z');
  `);
});
after(async () => {
  await app.close();
  await db.close();
});

const at = (hhmm: string) => `2026-12-07T${hhmm}:00.000Z`;

/** Пишем в базу напрямую, мимо кода приложения, — как импорт, админка или другой сервис. */
const insertDirect = (roomId: number, from: string, to: string) =>
  db.query('INSERT INTO bookings (room_id, user_id, title, starts_at, ends_at) VALUES ($1, 2, $2, $3, $4)', [
    roomId,
    'Импорт из календаря',
    at(from),
    at(to),
  ]);

async function expectPgError(promise: Promise<unknown>, code: string) {
  const err = await promise.then(
    () => assert.fail(`ожидалась ошибка Postgres ${code}, а запрос прошёл`),
    (e: unknown) => e,
  );
  assert.equal(pgCode(err), code);
}

describe('EXCLUDE-ограничение в схеме', () => {
  it('у таблицы bookings есть ограничение-исключение (contype = x)', async () => {
    const { rows } = await db.query(
      "SELECT conname FROM pg_constraint WHERE conrelid = 'bookings'::regclass AND contype = 'x'",
    );
    assert.equal(rows.length, 1, 'нужно одно EXCLUDE-ограничение на bookings');
  });

  it('прямой INSERT пересекающейся брони → ошибка 23P01', async () => {
    await expectPgError(insertDirect(1, '09:30', '10:30'), '23P01');
  });

  it('прямой UPDATE на занятое время → ошибка 23P01', async () => {
    await insertDirect(1, '11:00', '12:00');
    await expectPgError(
      db.query("UPDATE bookings SET starts_at = $1, ends_at = $2 WHERE title = 'Импорт из календаря'", [at('09:15'), at('09:45')]),
      '23P01',
    );
  });

  it('встык и в другой комнате база пропускает', async () => {
    await insertDirect(1, '10:00', '11:00');
    await insertDirect(2, '09:00', '10:00');
    const { rows } = await db.query<{ n: number }>('SELECT count(*)::int AS n FROM bookings');
    assert.equal(rows[0]!.n, 3);
  });
});

describe('PATCH /bookings/:id (перенос)', () => {
  const move = (id: number, from: string, to: string) =>
    app.inject({ method: 'PATCH', url: `/bookings/${id}`, payload: { startsAt: at(from), endsAt: at(to) } });

  it('на свободное время → 200 и новые даты', async () => {
    const res = await move(1, '15:00', '16:00');
    assert.equal(res.statusCode, 200);
    assert.equal(res.json().startsAt, at('15:00'));
    assert.equal(res.json().endsAt, at('16:00'));
  });

  it('на занятое время → 409 BOOKING_OVERLAP (а не 500 и не тихий успех)', async () => {
    await insertDirect(1, '11:00', '12:00'); // бронь №2
    const res = await move(2, '09:30', '10:30');
    assert.equal(res.statusCode, 409);
    assert.equal(res.json().error.code, 'BOOKING_OVERLAP');
    const { rows } = await db.query<{ starts_at: Date }>('SELECT starts_at FROM bookings WHERE id = 2');
    assert.equal(rows[0]!.starts_at.toISOString(), at('11:00'), 'бронь не должна сдвинуться');
  });

  it('сдвиг внутри собственного времени — не конфликт с самой собой', async () => {
    assert.equal((await move(1, '09:30', '10:30')).statusCode, 200);
  });

  it('несуществующая бронь → 404', async () => {
    assert.equal((await move(99, '15:00', '16:00')).statusCode, 404);
  });
});
