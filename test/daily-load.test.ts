import { describe, it, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createDb, type Db } from '../src/db.ts';
import { dailyLoad } from '../src/stats.ts';
import { loadFixtures } from './fixtures.ts';

// 1 дек: Альфа 09–10 и 11–11:30 (2 брони, 90 мин), Бета 10–11:30 (1, 90).
// 2 дек: Альфа 09–10 (1, 60), Бета 09–10 (1, 60), Гамма 14–16 (1, 120).
let db: Db;
before(async () => {
  db = await createDb();
});
after(async () => {
  await db?.close();
});
beforeEach(async () => {
  await db.exec('TRUNCATE bookings, rooms, users RESTART IDENTITY');
  await loadFixtures(db);
});

const day = (d: number) => new Date(`2026-12-${String(d).padStart(2, '0')}T00:00:00Z`);

describe('dailyLoad: GROUP BY', () => {
  it('группы «день + комната» с числом броней и минутами, по дню и id комнаты', async () => {
    assert.deepEqual(await dailyLoad(db, day(1), day(3)), [
      { day: '2026-12-01', roomId: 1, roomName: 'Альфа', bookings: 2, minutes: 90 },
      { day: '2026-12-01', roomId: 2, roomName: 'Бета', bookings: 1, minutes: 90 },
      { day: '2026-12-02', roomId: 1, roomName: 'Альфа', bookings: 1, minutes: 60 },
      { day: '2026-12-02', roomId: 2, roomName: 'Бета', bookings: 1, minutes: 60 },
      { day: '2026-12-02', roomId: 3, roomName: 'Гамма', bookings: 1, minutes: 120 },
    ]);
  });

  it('bookings и minutes — числа, а не строки', async () => {
    const [first] = await dailyLoad(db, day(1), day(2));
    assert.equal(typeof first?.bookings, 'number');
    assert.equal(typeof first?.minutes, 'number');
    assert.equal(typeof first?.day, 'string');
  });

  it('комнаты без броней в этот день в отчёт не попадают', async () => {
    const rows = await dailyLoad(db, day(1), day(3));
    assert.ok(!rows.some((r) => r.roomName === 'Дельта' || r.roomName === 'Альфа-2'));
  });
});

describe('dailyLoad: период и HAVING', () => {
  it('период [from, to): to не включается', async () => {
    const rows = await dailyLoad(db, day(1), day(2));
    assert.deepEqual(rows.map((r) => `${r.day} ${r.roomName}`), ['2026-12-01 Альфа', '2026-12-01 Бета']);
  });

  it('только 2 декабря', async () => {
    const rows = await dailyLoad(db, day(2), day(3));
    assert.deepEqual(rows.map((r) => r.roomName), ['Альфа', 'Бета', 'Гамма']);
  });

  it('minBookings: 2 — только загруженные пары (HAVING)', async () => {
    assert.deepEqual(await dailyLoad(db, day(1), day(3), { minBookings: 2 }), [
      { day: '2026-12-01', roomId: 1, roomName: 'Альфа', bookings: 2, minutes: 90 },
    ]);
  });

  it('день считается в UTC: бронь 3 дек 23:30–4 дек 00:30 относится к 3 декабря', async () => {
    await db.query(`INSERT INTO bookings (room_id, user_id, title, starts_at, ends_at) VALUES (4, 1, 'Ночной релиз', $1, $2)`, [
      new Date('2026-12-03T23:30:00Z'),
      new Date('2026-12-04T00:30:00Z'),
    ]);
    assert.deepEqual(await dailyLoad(db, day(3), day(5)), [
      { day: '2026-12-03', roomId: 4, roomName: 'Дельта', bookings: 1, minutes: 60 },
    ]);
  });
});
