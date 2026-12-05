import { describe, it, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createDb, type Db } from '../src/db.ts';
import { columns, expectPgError } from './pg.ts';

let db: Db;
before(async () => {
  db = await createDb();
});
after(async () => {
  await db?.close();
});
beforeEach(async () => {
  await db.exec(`
    TRUNCATE bookings, rooms, users RESTART IDENTITY;
    INSERT INTO rooms (name, capacity) VALUES ('Альфа', 4), ('Бета', 8);
    INSERT INTO users (email) VALUES ('anna@example.com'), ('boris@example.com');
  `);
});

const book = (roomId: number, userId: number, startsAt = '2026-12-01T10:00:00Z', endsAt = '2026-12-01T11:00:00Z') =>
  db.query<{ id: number; starts_at: Date; ends_at: Date }>(
    `INSERT INTO bookings (room_id, user_id, title, starts_at, ends_at) VALUES ($1, $2, 'Встреча', $3, $4)
     RETURNING id, starts_at, ends_at`,
    [roomId, userId, startsAt, endsAt],
  );
const countBookings = async () => (await db.query<{ n: number }>('SELECT count(*)::int AS n FROM bookings')).rows[0].n;

describe('схема bookings', () => {
  it('колонки и типы: id, room_id, user_id, title, starts_at, ends_at, created_at — все NOT NULL', async () => {
    const cols = await columns(db, 'bookings');
    assert.deepEqual(cols.map((c) => `${c.column_name}:${c.udt_name}`), [
      'id:int4',
      'room_id:int4',
      'user_id:int4',
      'title:text',
      'starts_at:timestamptz',
      'ends_at:timestamptz',
      'created_at:timestamptz',
    ]);
    for (const c of cols) assert.equal(c.is_nullable, 'NO', `${c.column_name} должна быть NOT NULL`);
    assert.equal(cols[0].is_identity, 'YES');
  });

  it('timestamptz хранит момент: 10:00+03:00 читается как 07:00Z', async () => {
    const { rows } = await book(1, 1, '2026-12-01T10:00:00+03:00', '2026-12-01T11:00:00+03:00');
    assert.ok(rows[0].starts_at instanceof Date);
    assert.equal(rows[0].starts_at.toISOString(), '2026-12-01T07:00:00.000Z');
  });

  it('конец не позже начала — ошибка 23514 на bookings_time_check', async () => {
    await expectPgError(book(1, 1, '2026-12-01T10:00:00Z', '2026-12-01T10:00:00Z'), '23514', 'bookings_time_check');
    await expectPgError(book(1, 1, '2026-12-01T11:00:00Z', '2026-12-01T10:00:00Z'), '23514', 'bookings_time_check');
  });
});

describe('внешние ключи', () => {
  it('бронь несуществующей комнаты — 23503 на bookings_room_id_fkey', async () => {
    await expectPgError(book(99, 1), '23503', 'bookings_room_id_fkey');
  });

  it('бронь от несуществующего пользователя — 23503 на bookings_user_id_fkey', async () => {
    await expectPgError(book(1, 99), '23503', 'bookings_user_id_fkey');
  });

  it('комнату с бронями удалить нельзя: RESTRICT — ошибка 23001, бронь остаётся', async () => {
    await book(1, 1);
    // Явный RESTRICT даёт 23001 (restrict_violation); NO ACTION по умолчанию дал бы 23503.
    await expectPgError(db.query('DELETE FROM rooms WHERE id = 1'), '23001', 'bookings_room_id_fkey');
    assert.equal(await countBookings(), 1);
  });

  it('комната без броней удаляется спокойно', async () => {
    await book(1, 1);
    const { affectedRows } = await db.query('DELETE FROM rooms WHERE id = 2');
    assert.equal(affectedRows, 1);
  });

  it('удалили пользователя — удалились его брони (CASCADE), чужие на месте', async () => {
    await book(1, 1);
    await book(2, 1);
    await book(2, 2, '2026-12-02T10:00:00Z', '2026-12-02T11:00:00Z');
    await db.query('DELETE FROM users WHERE id = 1');
    const { rows } = await db.query<{ user_id: number }>('SELECT user_id FROM bookings');
    assert.deepEqual(rows, [{ user_id: 2 }]);
  });
});
