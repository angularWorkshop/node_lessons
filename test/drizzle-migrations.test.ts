import { describe, it, after, before } from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { getTableConfig } from 'drizzle-orm/pg-core';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../src/app.ts';
import { createDb, type Db } from '../src/db.ts';
import { pgCode } from '../src/errors.ts';
import { createRepos } from '../src/repos.ts';
import { bookingAttendees, bookings, rooms, users } from '../src/schema.ts';

const DRIZZLE_DIR = fileURLToPath(new URL('../drizzle/', import.meta.url));

let db: Db;
before(async () => {
  db = await createDb();
});
after(async () => {
  await db.close();
});

const regclass = async (name: string) =>
  (await db.query<{ t: string | null }>('SELECT to_regclass($1)::text AS t', [name])).rows[0]!.t;
const drizzleJournal = async (target: Db = db) =>
  (await target.query<{ hash: string }>('SELECT hash FROM drizzle.__drizzle_migrations ORDER BY id')).rows;

describe('createDb() и миграции drizzle/', () => {
  it('createDb применяет миграции из drizzle/: в drizzle.__drizzle_migrations две записи', async () => {
    assert.equal(await regclass('drizzle.__drizzle_migrations'), 'drizzle.__drizzle_migrations');
    assert.equal((await drizzleJournal()).length, 2);
  });

  it('своего журнала schema_migrations больше нет — учёт ведёт Drizzle', async () => {
    assert.equal(await regclass('schema_migrations'), null);
  });

  it('повторный migrate() на той же базе ничего не применяет и не падает', async () => {
    await migrate(drizzle(db), { migrationsFolder: DRIZZLE_DIR });
    assert.equal((await drizzleJournal()).length, 2);
  });

  it('база на диске: второй запуск createDb не падает, данные на месте', async () => {
    const parent = fileURLToPath(new URL('../data/', import.meta.url));
    const dataDir = `${parent}test-${process.pid}-${Date.now()}`;
    await mkdir(parent, { recursive: true });
    try {
      const first = await createDb({ dataDir });
      await first.query("INSERT INTO rooms (name, capacity) VALUES ('Альфа', 4)");
      await first.close();
      const second = await createDb({ dataDir });
      const { rows } = await second.query<{ name: string }>('SELECT name FROM rooms');
      const journal = await drizzleJournal(second);
      await second.close();
      assert.deepEqual(rows, [{ name: 'Альфа' }]);
      assert.equal(journal.length, 2);
    } finally {
      await rm(dataDir, { recursive: true, force: true });
    }
  });
});

describe('база после миграций Drizzle', () => {
  it('колонки всех таблиц совпадают со схемой src/schema.ts', async () => {
    for (const table of [rooms, users, bookings, bookingAttendees]) {
      const { name, columns } = getTableConfig(table);
      const { rows } = await db.query<{ column_name: string }>(
        'SELECT column_name FROM information_schema.columns WHERE table_name = $1 ORDER BY column_name',
        [name],
      );
      assert.deepEqual(
        rows.map((r) => r.column_name),
        columns.map((c) => c.name).sort(),
        `колонки ${name}`,
      );
    }
  });

  it('custom-миграция с EXCLUDE на месте: пересечение → 23P01, встык — можно', async () => {
    await db.exec(`
      INSERT INTO rooms (name, capacity) VALUES ('Бронируемая', 6);
      INSERT INTO users (email) VALUES ('exclude@example.com');
      INSERT INTO bookings (room_id, user_id, title, starts_at, ends_at)
        VALUES (currval('rooms_id_seq'), currval('users_id_seq'), 'A', '2026-12-07T09:00:00Z', '2026-12-07T10:00:00Z');
    `);
    const insert = (from: string, to: string) =>
      db.query(
        "INSERT INTO bookings (room_id, user_id, title, starts_at, ends_at) VALUES ((SELECT id FROM rooms WHERE name = 'Бронируемая'), (SELECT id FROM users WHERE email = 'exclude@example.com'), 'B', $1, $2)",
        [`2026-12-07T${from}:00Z`, `2026-12-07T${to}:00Z`],
      );
    const err = await insert('09:30', '10:30').then(
      () => assert.fail('пересечение должно упасть'),
      (e: unknown) => e,
    );
    assert.equal(pgCode(err), '23P01');
    await insert('10:00', '11:00');
  });

  it('приложение работает поверх новой схемы: комнаты, брони, 409 на пересечение', async () => {
    const fresh = await createDb();
    await fresh.exec("INSERT INTO users (email, role) VALUES ('admin@example.com', 'admin'), ('anna@example.com', 'user')");
    const app: FastifyInstance = buildApp(createRepos(fresh));
    try {
      assert.equal((await app.inject({ method: 'POST', url: '/rooms', payload: { name: 'Альфа', capacity: 4 } })).statusCode, 201);
      const slot = { roomId: 1, userId: 2, title: 'Планёрка', startsAt: '2026-12-07T09:00:00Z', endsAt: '2026-12-07T10:00:00Z' };
      assert.equal((await app.inject({ method: 'POST', url: '/bookings', payload: slot })).statusCode, 201);
      assert.equal((await app.inject({ method: 'POST', url: '/bookings', payload: slot })).statusCode, 409);
      const list = await app.inject({ method: 'GET', url: '/bookings' });
      assert.equal(list.json().items[0].room.name, 'Альфа');
      assert.equal(list.json().items[0].userId, 2);
    } finally {
      await app.close();
      await fresh.close();
    }
  });
});
