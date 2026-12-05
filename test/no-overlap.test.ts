import { describe, it, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createDb, type Db } from '../src/db.ts';
import { createBooking } from '../src/bookings.ts';
import { AppError } from '../src/errors.ts';
import { expectPgError } from './pg.ts';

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
    INSERT INTO bookings (room_id, user_id, title, starts_at, ends_at)
      VALUES (1, 1, 'Планёрка', '2026-12-01T10:00Z', '2026-12-01T11:00Z');
  `);
});

/** Бронь на 1 декабря: время в формате ЧЧ:ММ (UTC). */
const book = (roomId: number, start: string, end: string) =>
  db.query(
    `INSERT INTO bookings (room_id, user_id, title, starts_at, ends_at) VALUES ($1, 2, 'Встреча', $2, $3)`,
    [roomId, `2026-12-01T${start}Z`, `2026-12-01T${end}Z`],
  );

describe('EXCLUDE: пересечения в одной комнате запрещены', () => {
  it('частичное пересечение (10:30–11:30 поверх 10:00–11:00) — 23P01 на bookings_no_overlap', async () => {
    await expectPgError(book(1, '10:30', '11:30'), '23P01', 'bookings_no_overlap');
  });

  it('бронь внутри существующей (10:15–10:45) — 23P01', async () => {
    await expectPgError(book(1, '10:15', '10:45'), '23P01', 'bookings_no_overlap');
  });

  it('бронь, накрывающая существующую (09:00–12:00) — 23P01', async () => {
    await expectPgError(book(1, '09:00', '12:00'), '23P01', 'bookings_no_overlap');
  });

  it('UPDATE, который сдвигает бронь на занятое время, — тоже 23P01', async () => {
    await book(1, '12:00', '13:00');
    await expectPgError(
      db.query(`UPDATE bookings SET starts_at = '2026-12-01T10:30Z' WHERE starts_at = '2026-12-01T12:00Z'`),
      '23P01',
      'bookings_no_overlap',
    );
  });
});

describe('что разрешено', () => {
  it('стык: 11:00–12:00 и 09:00–10:00 рядом с 10:00–11:00 проходят', async () => {
    await book(1, '11:00', '12:00');
    await book(1, '09:00', '10:00');
  });

  it('то же время в другой комнате проходит', async () => {
    await book(2, '10:00', '11:00');
  });
});

describe('createBooking и mapDbError', () => {
  it('пересечение превращается в AppError 409 BOOKING_OVERLAP', async () => {
    await assert.rejects(
      createBooking(db, { roomId: 1, userId: 2, title: 'Синк', startsAt: '2026-12-01T10:30Z', endsAt: '2026-12-01T11:30Z' }),
      (err: unknown) => {
        assert.ok(err instanceof AppError, `ожидали AppError, получили ${(err as Error).message}`);
        assert.equal(err.status, 409);
        assert.equal(err.code, 'BOOKING_OVERLAP');
        assert.deepEqual(err.details, { constraint: 'bookings_no_overlap' });
        return true;
      },
    );
  });

  it('свободное время — бронь с полями в camelCase', async () => {
    const booking = await createBooking(db, {
      roomId: 1,
      userId: 2,
      title: 'Синк',
      startsAt: '2026-12-01T11:00Z',
      endsAt: '2026-12-01T11:30Z',
    });
    assert.deepEqual(booking, {
      id: 2,
      roomId: 1,
      userId: 2,
      title: 'Синк',
      startsAt: new Date('2026-12-01T11:00Z'),
      endsAt: new Date('2026-12-01T11:30Z'),
    });
  });
});
