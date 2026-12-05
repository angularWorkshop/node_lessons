import { describe, it, before, beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../src/app.ts';
import { createDb, type Db } from '../src/db.ts';
import { createRepos } from '../src/repos.ts';
import { recordQueries } from './helpers.ts';

let db: Db;
let app: FastifyInstance;
before(async () => {
  db = await createDb();
  app = buildApp(createRepos(db));
});

// 7 броней в двух комнатах. Вставляем вперемешку, поэтому порядок id ≠ порядок времени,
// а у трёх пар броней одинаковое начало (в разных комнатах).
const SEED: Array<[number, string]> = [
  [1, '11:00'],
  [2, '09:00'],
  [1, '09:00'],
  [2, '13:00'],
  [1, '12:00'],
  [2, '10:00'],
  [1, '10:00'],
];
// Ожидаемый порядок (startsAt, id): 09:00 id2, 09:00 id3, 10:00 id6, 10:00 id7, 11:00 id1, 12:00 id5, 13:00 id4
const ORDER = [2, 3, 6, 7, 1, 5, 4];

const at = (hhmm: string) => `2026-12-07T${hhmm}:00.000Z`;
const insert = (roomId: number, from: string) => {
  const end = new Date(new Date(at(from)).getTime() + 30 * 60 * 1000);
  return db.query('INSERT INTO bookings (room_id, user_id, title, starts_at, ends_at) VALUES ($1, 2, $2, $3, $4)', [
    roomId,
    `Бронь ${roomId} ${from}`,
    at(from),
    end,
  ]);
};

beforeEach(async () => {
  await db.exec(`
    TRUNCATE booking_attendees, bookings, rooms, users RESTART IDENTITY CASCADE;
    INSERT INTO users (email, role) VALUES ('admin@example.com', 'admin'), ('anna@example.com', 'user'), ('boris@example.com', 'user');
    INSERT INTO rooms (name, capacity) VALUES ('Альфа', 6), ('Бета', 10);
  `);
  for (const [roomId, from] of SEED) await insert(roomId, from);
});
after(async () => {
  await app.close();
  await db.close();
});

interface CursorPage {
  items: Array<{ id: number; roomId: number; startsAt: string }>;
  limit: number;
  nextCursor: string | null;
}

async function page(query: Record<string, string>): Promise<CursorPage> {
  const res = await app.inject({ method: 'GET', url: '/bookings', query });
  assert.equal(res.statusCode, 200, `GET /bookings ${JSON.stringify(query)} → ${res.statusCode} ${res.body}`);
  return res.json() as CursorPage;
}

/** Идёт по nextCursor до конца и собирает id всех броней. */
async function walk(query: Record<string, string>): Promise<number[]> {
  const ids: number[] = [];
  let cursor: string | null = null;
  for (let guard = 0; guard < 20; guard++) {
    const p: CursorPage = await page(cursor ? { ...query, cursor } : query);
    ids.push(...p.items.map((b) => b.id));
    if (p.nextCursor === null) return ids;
    cursor = p.nextCursor;
  }
  return assert.fail('nextCursor не становится null');
}

describe('GET /bookings: курсорная пагинация', () => {
  it('первая страница: { items, limit, nextCursor }, порядок — по началу, затем по id', async () => {
    const p = await page({ limit: '3' });
    assert.deepEqual(Object.keys(p).sort(), ['items', 'limit', 'nextCursor']);
    assert.deepEqual(
      p.items.map((b) => b.id),
      ORDER.slice(0, 3),
    );
    assert.equal(p.limit, 3);
    assert.equal(typeof p.nextCursor, 'string');
    assert.equal((await page({})).limit, 20, 'limit по умолчанию — 20');
  });

  it('проход по nextCursor собирает все брони ровно по одному разу и по порядку', async () => {
    assert.deepEqual(await walk({ limit: '2' }), ORDER);
    assert.deepEqual(await walk({ limit: '1' }), ORDER, 'с limit=1 каждая граница страницы — между равными startsAt');
  });

  it('nextCursor = null, только когда дальше ничего нет (ровно limit элементов — тоже конец)', async () => {
    assert.equal((await page({ limit: '7' })).nextCursor, null);
    assert.equal(typeof (await page({ limit: '6' })).nextCursor, 'string');
  });

  it('вставка «перед» уже показанной страницей не дублирует брони на следующей', async () => {
    const first = await page({ limit: '3' });
    await insert(2, '08:00'); // новая бронь встаёт в начало списка
    const second = await page({ limit: '3', cursor: first.nextCursor! });
    assert.deepEqual(
      second.items.map((b) => b.id),
      ORDER.slice(3, 6),
    );
  });

  it('фильтр roomId работает вместе с курсором', async () => {
    const ids = await walk({ roomId: '1', limit: '2' });
    assert.deepEqual(ids, [3, 7, 1, 5]);
  });

  it('битый курсор → 400 VALIDATION с полем cursor', async () => {
    const garbage = await app.inject({ method: 'GET', url: '/bookings', query: { cursor: 'не-курсор' } });
    assert.equal(garbage.statusCode, 400);
    assert.equal(garbage.json().error.details[0].field, 'cursor');
    const wrongShape = Buffer.from(JSON.stringify({ id: 1 })).toString('base64url');
    assert.equal((await app.inject({ method: 'GET', url: '/bookings', query: { cursor: wrongShape } })).statusCode, 400);
  });

  it('в SQL нет OFFSET: база не читает пропущенные строки', async () => {
    const first = await page({ limit: '2' });
    const spy = recordQueries(db);
    try {
      await page({ limit: '2', cursor: first.nextCursor! });
    } finally {
      spy.stop();
    }
    assert.ok(spy.calls.length > 0);
    for (const { sql } of spy.calls) assert.doesNotMatch(sql, /\bOFFSET\b/i);
  });
});
