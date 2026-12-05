import { describe, it, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createDb, type Db } from '../src/db.ts';
import { bookingGaps, roomRanking } from '../src/stats.ts';
import { loadFixtures } from './fixtures.ts';

// Брони: Альфа — 3 (1 дек 09–10, 11–11:30; 2 дек 09–10), Бета — 2 (1 дек 10–11:30; 2 дек 09–10),
// Гамма — 1 (2 дек 14–16), Дельта и Альфа-2 — 0.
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
const at = (d: number, time: string) => new Date(`2026-12-0${d}T${time}:00Z`);
const ranks = async (from: Date, to: Date) => (await roomRanking(db, from, to)).map((r) => `${r.rank}:${r.roomName}:${r.bookings}`);

describe('roomRanking: rank()', () => {
  it('все комнаты по числу броней, без броней — тоже в рейтинге', async () => {
    assert.deepEqual(await roomRanking(db, day(1), day(3)), [
      { roomId: 1, roomName: 'Альфа', bookings: 3, rank: 1 },
      { roomId: 2, roomName: 'Бета', bookings: 2, rank: 2 },
      { roomId: 3, roomName: 'Гамма', bookings: 1, rank: 3 },
      { roomId: 4, roomName: 'Дельта', bookings: 0, rank: 4 },
      { roomId: 5, roomName: 'Альфа-2', bookings: 0, rank: 4 },
    ]);
  });

  it('равные делят место, следующее пропускается', async () => {
    await db.query(`INSERT INTO bookings (room_id, user_id, title, starts_at, ends_at) VALUES (3, 1, 'x', $1, $2)`, [
      at(1, '12:00'),
      at(1, '13:00'),
    ]);
    assert.deepEqual(await ranks(day(1), day(3)), ['1:Альфа:3', '2:Бета:2', '2:Гамма:2', '4:Дельта:0', '4:Альфа-2:0']);
  });

  it('период учитывается, а комнаты без броней в нём не пропадают', async () => {
    assert.deepEqual(await ranks(day(2), day(3)), ['1:Альфа:1', '1:Бета:1', '1:Гамма:1', '4:Дельта:0', '4:Альфа-2:0']);
  });
});

describe('bookingGaps: lag()', () => {
  it('брони комнаты по порядку; у первой брони дня нет предыдущей', async () => {
    const rows = await bookingGaps(db, 1);
    assert.deepEqual(rows.map((r) => r.title), ['Планёрка', 'Созвон', 'Планёрка']);
    assert.equal(rows[0].prevEndsAt, null);
    assert.equal(rows[0].gapMinutes, null);
  });

  it('перерыв между 10:00 и 11:00 — 60 минут, число и Date', async () => {
    const [, second] = await bookingGaps(db, 1);
    assert.deepEqual(second, {
      id: 3,
      title: 'Созвон',
      startsAt: at(1, '11:00'),
      endsAt: at(1, '11:30'),
      prevEndsAt: at(1, '10:00'),
      gapMinutes: 60,
    });
  });

  it('новый день — окно начинается заново', async () => {
    const rows = await bookingGaps(db, 1);
    assert.equal(rows[2].prevEndsAt, null);
    assert.equal(rows[2].gapMinutes, null);
  });

  it('брони других комнат не влияют; стык даёт перерыв 0', async () => {
    await db.query(`INSERT INTO bookings (room_id, user_id, title, starts_at, ends_at) VALUES (2, 1, 'Стык', $1, $2)`, [
      at(1, '11:30'),
      at(1, '12:00'),
    ]);
    const rows = await bookingGaps(db, 2);
    assert.deepEqual(
      rows.map((r) => [r.title, r.gapMinutes]),
      [
        ['Ретро', null],
        ['Стык', 0],
        ['Собеседование', null],
      ],
    );
  });
});
