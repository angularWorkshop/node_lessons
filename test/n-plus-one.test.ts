import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../src/app.ts';
import { createDb, type Db } from '../src/db.ts';
import { createRepos } from '../src/repos.ts';
import { recordQueries } from './helpers.ts';

// Тесты только читают: одна база на файл. 5 комнат, по 6 броней в каждой — 30 броней.
const ROOMS = ['Альфа', 'Бета', 'Гамма', 'Дельта', 'Эпсилон'];
let db: Db;
let app: FastifyInstance;
before(async () => {
  db = await createDb();
  await db.exec("INSERT INTO users (email, role) VALUES ('admin@example.com', 'admin'), ('anna@example.com', 'user'), ('boris@example.com', 'user')");
  for (const name of ROOMS) await db.query('INSERT INTO rooms (name, capacity) VALUES ($1, 8)', [name]);
  for (let i = 0; i < 30; i++) {
    const start = new Date(Date.UTC(2026, 11, 7, 8 + Math.floor(i / 5)));
    await db.query('INSERT INTO bookings (room_id, user_id, title, starts_at, ends_at) VALUES ($1, 2, $2, $3, $4)', [
      1 + (i % 5),
      `Встреча ${i + 1}`,
      start,
      new Date(start.getTime() + 30 * 60 * 1000),
    ]);
  }
  app = buildApp(createRepos(db));
});
after(async () => {
  await app.close();
  await db.close();
});

interface Item {
  id: number;
  roomId: number;
  room: { id: number; name: string };
}
interface CursorPage {
  items: Item[];
  limit: number;
  nextCursor: string | null;
}

/** Запрос списка + сколько запросов к базе он сделал. */
async function listCounted(query: Record<string, string>): Promise<{ page: CursorPage; queries: number }> {
  const spy = recordQueries(db);
  try {
    const res = await app.inject({ method: 'GET', url: '/bookings', query });
    assert.equal(res.statusCode, 200, res.body);
    return { page: res.json() as CursorPage, queries: spy.calls.length };
  } finally {
    spy.stop();
  }
}

describe('GET /bookings: брони вместе с комнатами', () => {
  it('у каждой брони есть room { id, name } её комнаты, конверт прежний', async () => {
    const { page } = await listCounted({ limit: '10' });
    assert.equal(page.items.length, 10);
    assert.equal(typeof page.nextCursor, 'string');
    for (const b of page.items) {
      assert.deepEqual(b.room, { id: b.roomId, name: ROOMS[b.roomId - 1] });
    }
  });

  it('страница из 20 броней — не больше 2 запросов к базе', async () => {
    const { page, queries } = await listCounted({ limit: '20' });
    assert.equal(page.items.length, 20);
    assert.ok(queries <= 2, `запросов к базе: ${queries} — это N+1`);
  });

  it('число запросов не растёт вместе с размером страницы', async () => {
    const small = await listCounted({ limit: '2' });
    const big = await listCounted({ limit: '30' });
    assert.equal(big.queries, small.queries, `limit=2 → ${small.queries} запросов, limit=30 → ${big.queries}`);
  });

  it('курсор и roomId работают как раньше', async () => {
    const first = await listCounted({ roomId: '3', limit: '4' });
    const second = await listCounted({ roomId: '3', limit: '4', cursor: first.page.nextCursor! });
    const items = [...first.page.items, ...second.page.items];
    assert.equal(items.length, 6);
    assert.equal(second.page.nextCursor, null);
    assert.ok(items.every((b) => b.room.name === 'Гамма'));
  });
});
