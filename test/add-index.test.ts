import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createDb, type Db } from '../src/db.ts';
import { explain } from '../src/explain.ts';
import { bookingsOnDay, bookingsOnDayQuery, userBookings, userBookingsQuery } from '../src/bookings.ts';
import { loadBulk } from './bulk.ts';

// Проверяем план (есть ли Seq Scan, какой индекс), а не время: оно зависит от машины.
let db: Db;
before(async () => {
  db = await createDb();
  await loadBulk(db);
});
after(async () => {
  await db?.close();
});

/** Индексы таблицы bookings с ведущей (первой) колонкой. */
async function bookingIndexes(): Promise<Array<{ name: string; first: string }>> {
  const { rows } = await db.query<{ name: string; first: string }>(
    `SELECT c.relname AS name, a.attname AS first
       FROM pg_index i
       JOIN pg_class c ON c.oid = i.indexrelid
       LEFT JOIN pg_attribute a ON a.attrelid = i.indrelid AND a.attnum = i.indkey[0]
      WHERE i.indrelid = 'bookings'::regclass`,
  );
  return rows;
}
const indexesLeadingWith = async (column: string) => (await bookingIndexes()).filter((i) => i.first === column).map((i) => i.name);

describe('миграция 005', () => {
  it('у bookings есть индекс с ведущей колонкой user_id', async () => {
    assert.ok((await indexesLeadingWith('user_id')).length > 0, `индексы bookings: ${JSON.stringify(await bookingIndexes())}`);
  });

  it('у bookings есть индекс с ведущей колонкой starts_at', async () => {
    assert.ok((await indexesLeadingWith('starts_at')).length > 0, `индексы bookings: ${JSON.stringify(await bookingIndexes())}`);
  });
});

describe('«мои брони»', () => {
  it('план без Seq Scan и через индекс по user_id', async () => {
    const { sql, params } = userBookingsQuery(5);
    const plan = await explain(db, sql, params);
    assert.ok(!plan.nodeTypes.includes('Seq Scan'), `план: ${JSON.stringify(plan)}`);
    const byUser = await indexesLeadingWith('user_id');
    assert.ok(plan.indexes.some((i) => byUser.includes(i)), `план: ${JSON.stringify(plan)}`);
  });

  it('результат: только брони пользователя, по времени', async () => {
    const rows = await userBookings(db, 5);
    const { rows: expected } = await db.query<{ n: number }>('SELECT count(*)::int AS n FROM bookings WHERE user_id = 5');
    assert.equal(rows.length, expected[0].n);
    assert.ok(rows.length > 0);
    assert.ok(rows.every((b) => b.userId === 5));
    assert.ok(rows.every((b, i) => i === 0 || rows[i - 1].startsAt <= b.startsAt));
  });
});

describe('брони за день', () => {
  it('план без Seq Scan и через индекс по starts_at', async () => {
    const { sql, params } = bookingsOnDayQuery('2026-01-10');
    const plan = await explain(db, sql, params);
    assert.ok(!plan.nodeTypes.includes('Seq Scan'), `план: ${JSON.stringify(plan)}`);
    const byStart = await indexesLeadingWith('starts_at');
    assert.ok(plan.indexes.some((i) => byStart.includes(i)), `план: ${JSON.stringify(plan)}`);
  });

  it('результат: 480 броней (24 часа × 20 комнат) внутри суток UTC, по времени', async () => {
    const rows = await bookingsOnDay(db, '2026-01-10');
    assert.equal(rows.length, 480);
    assert.equal(rows[0].startsAt.toISOString(), '2026-01-10T00:00:00.000Z');
    assert.equal(rows.at(-1)?.startsAt.toISOString(), '2026-01-10T23:00:00.000Z');
    assert.ok(rows.every((b, i) => i === 0 || rows[i - 1].startsAt <= b.startsAt));
  });

  it('выражение над колонкой индекс по starts_at не использует — Seq Scan', async () => {
    const plan = await explain(db, `SELECT id FROM bookings WHERE (starts_at AT TIME ZONE 'UTC')::date = $1::date`, ['2026-01-10']);
    assert.ok(plan.nodeTypes.includes('Seq Scan'), `план: ${JSON.stringify(plan)}`);
  });
});
