import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createDb, type Db } from '../src/db.ts';
import { listBookings, type BookingFilter } from '../src/reports.ts';
import { loadFixtures } from './fixtures.ts';

// Данные: Альфа(1), Бета(2), Гамма(3), Дельта(4), Альфа-2(5); admin(1), anna(2), boris(3).
// Брони 1 декабря: 1 Планёрка Альфа 09–10 anna, 2 Ретро Бета 10–11:30 boris, 3 Созвон Альфа 11–11:30 boris;
//       2 декабря: 4 Демо Гамма 14–16 anna, 5 Собеседование Бета 09–10 admin, 6 Планёрка Альфа 09–10 anna.
let db: Db;
before(async () => {
  db = await createDb();
  await loadFixtures(db);
});
after(async () => {
  await db?.close();
});

const at = (day: number, time: string) => new Date(`2026-12-0${day}T${time}:00Z`);
const ids = async (filter: BookingFilter = {}) => (await listBookings(db, filter)).map((b) => b.id);

describe('listBookings: JOIN', () => {
  it('бронь приходит с названием комнаты и email автора, ровно эти поля', async () => {
    const rows = await listBookings(db);
    assert.deepEqual(rows[0], {
      id: 1,
      title: 'Планёрка',
      startsAt: at(1, '09:00'),
      endsAt: at(1, '10:00'),
      roomId: 1,
      roomName: 'Альфа',
      userId: 2,
      userEmail: 'anna@example.com',
    });
  });

  it('у каждой брони свои комната и автор', async () => {
    const rows = await listBookings(db);
    assert.deepEqual(
      rows.map((b) => `${b.id}:${b.roomName}:${b.userEmail}`),
      [
        '1:Альфа:anna@example.com',
        '2:Бета:boris@example.com',
        '3:Альфа:boris@example.com',
        '5:Бета:admin@example.com',
        '6:Альфа:anna@example.com',
        '4:Гамма:anna@example.com',
      ],
    );
  });

  it('порядок — по началу брони, при равенстве по id', async () => {
    assert.deepEqual(await ids(), [1, 2, 3, 5, 6, 4]);
  });
});

describe('listBookings: фильтры', () => {
  it('roomId — только брони комнаты', async () => {
    assert.deepEqual(await ids({ roomId: 1 }), [1, 3, 6]);
  });

  it('userId — только брони автора', async () => {
    assert.deepEqual(await ids({ userId: 2 }), [1, 6, 4]);
  });

  it('from/to — брони, пересекающие период', async () => {
    assert.deepEqual(await ids({ from: at(1, '10:30'), to: at(1, '11:15') }), [2, 3]);
    assert.deepEqual(await ids({ from: at(2, '00:00') }), [5, 6, 4]);
    assert.deepEqual(await ids({ to: at(1, '10:00') }), [1]);
  });

  it('касание границы — не пересечение', async () => {
    assert.deepEqual(await ids({ to: at(1, '09:00') }), []);
    assert.deepEqual(await ids({ from: at(2, '16:00') }), []);
  });

  it('фильтры комбинируются; комната без броней — пустой список', async () => {
    assert.deepEqual(await ids({ roomId: 1, userId: 2, from: at(2, '00:00') }), [6]);
    assert.deepEqual(await ids({ roomId: 4 }), []);
  });
});
