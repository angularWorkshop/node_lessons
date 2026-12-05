import { describe, it, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createDb, type Db } from '../src/db.ts';
import { freeRooms, roomsNeverBooked } from '../src/reports.ts';
import { loadFixtures } from './fixtures.ts';

// Альфа(1, 4 места): 1 дек 09–10, 11–11:30; 2 дек 09–10. Бета(2, 8): 1 дек 10–11:30; 2 дек 09–10.
// Гамма(3, 12): 2 дек 14–16. Дельта(4, 8) и Альфа-2(5, 20) — без броней.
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

const at = (day: number, time: string) => new Date(`2026-12-0${day}T${time}:00Z`);
const names = (rows: Array<{ name: string }>) => rows.map((r) => r.name);

describe('roomsNeverBooked: LEFT JOIN', () => {
  it('комнаты без броней — Дельта и Альфа-2, с полями id, name, capacity', async () => {
    assert.deepEqual(await roomsNeverBooked(db), [
      { id: 4, name: 'Дельта', capacity: 8 },
      { id: 5, name: 'Альфа-2', capacity: 20 },
    ]);
  });

  it('забронировали Дельту — осталась одна Альфа-2', async () => {
    await db.query(`INSERT INTO bookings (room_id, user_id, title, starts_at, ends_at) VALUES (4, 1, 'x', $1, $2)`, [
      at(3, '10:00'),
      at(3, '11:00'),
    ]);
    assert.deepEqual(names(await roomsNeverBooked(db)), ['Альфа-2']);
  });

  it('броней нет совсем — все комнаты, без дублей', async () => {
    await db.exec('DELETE FROM bookings');
    assert.deepEqual(names(await roomsNeverBooked(db)), ['Альфа', 'Бета', 'Гамма', 'Дельта', 'Альфа-2']);
  });
});

describe('freeRooms: NOT EXISTS', () => {
  it('1 дек 09:30–10:30 заняты Альфа и Бета', async () => {
    assert.deepEqual(names(await freeRooms(db, at(1, '09:30'), at(1, '10:30'))), ['Гамма', 'Дельта', 'Альфа-2']);
  });

  it('стык не мешает: 1 дек 10:00–11:00 Альфа свободна', async () => {
    assert.deepEqual(names(await freeRooms(db, at(1, '10:00'), at(1, '11:00'))), ['Альфа', 'Гамма', 'Дельта', 'Альфа-2']);
  });

  it('брони в другие дни не мешают, и у комнаты с тремя бронями нет дублей', async () => {
    assert.deepEqual(names(await freeRooms(db, at(3, '09:00'), at(3, '18:00'))), ['Альфа', 'Бета', 'Гамма', 'Дельта', 'Альфа-2']);
  });

  it('minCapacity отсекает маленькие комнаты', async () => {
    assert.deepEqual(names(await freeRooms(db, at(2, '08:00'), at(2, '20:00'), 8)), ['Дельта', 'Альфа-2']);
    assert.deepEqual(names(await freeRooms(db, at(2, '15:00'), at(2, '16:00'), 10)), ['Альфа-2']);
  });
});
