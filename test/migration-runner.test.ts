import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { buildApp } from '../src/app.ts';
import { createDb } from '../src/db.ts';
import { migrate } from '../src/migrate.ts';

const fixture = (name: string) => fileURLToPath(new URL(`./fixtures/${name}/`, import.meta.url));
const BASIC = ['001_rooms.sql', '002_seed_rooms.sql', '010_rooms_floor.sql'];

describe('migrate(db, dir)', () => {
  // Каждому тесту — пустая база без таблиц: раннер проверяем с нуля.
  let db: PGlite;
  beforeEach(async () => {
    db = new PGlite();
    await db.waitReady;
  });
  afterEach(async () => {
    await db.close();
  });

  const count = async (table: string) =>
    (await db.query<{ n: number }>(`SELECT count(*)::int AS n FROM ${table}`)).rows[0]!.n;

  it('применяет только *.sql, по порядку имён, и возвращает их список', async () => {
    assert.deepEqual(await migrate(db, fixture('basic')), BASIC);
    // 010 добавил колонку floor к таблице из 001 и данным из 002 — значит, порядок соблюдён
    const { rows } = await db.query('SELECT name, floor FROM rooms ORDER BY id');
    assert.deepEqual(rows, [
      { name: 'Альфа', floor: 1 },
      { name: 'Бета', floor: 1 },
    ]);
  });

  it('записывает применённые файлы в schema_migrations (name, applied_at)', async () => {
    await migrate(db, fixture('basic'));
    const { rows } = await db.query<{ name: string; applied_at: Date }>(
      'SELECT name, applied_at FROM schema_migrations ORDER BY name',
    );
    assert.deepEqual(
      rows.map((r) => r.name),
      BASIC,
    );
    assert.ok(rows.every((r) => r.applied_at instanceof Date), 'applied_at должен заполняться');
  });

  it('повторный запуск ничего не применяет и возвращает []', async () => {
    await migrate(db, fixture('basic'));
    assert.deepEqual(await migrate(db, fixture('basic')), []);
    assert.equal(await count('rooms'), 2, 'seed не должен выполниться второй раз');
  });

  it('новый файл применяется, уже применённые — нет', async () => {
    await migrate(db, fixture('basic'));
    assert.deepEqual(await migrate(db, fixture('basic-plus')), ['020_bookings.sql']);
    assert.equal(await count('bookings'), 0);
    assert.equal(await count('rooms'), 2);
  });
});

describe('createDb()', () => {
  it('применяет миграции проекта: API комнат работает', async () => {
    const real = await createDb();
    const app = buildApp(real);
    try {
      const created = await app.inject({ method: 'POST', url: '/rooms', payload: { name: 'Альфа', capacity: 4 } });
      assert.equal(created.statusCode, 201);
      assert.equal((await app.inject({ method: 'GET', url: '/rooms' })).json().total, 1);
    } finally {
      await app.close();
      await real.close();
    }
  });

  it('база на диске: второй запуск на той же папке не падает и не теряет данные', async () => {
    const parent = fileURLToPath(new URL('../data/', import.meta.url));
    const dataDir = `${parent}test-${process.pid}-${Date.now()}`;
    await mkdir(parent, { recursive: true });
    try {
      const first = await createDb({ dataDir });
      await first.query("INSERT INTO rooms (name, capacity) VALUES ('Альфа', 4)");
      await first.close();

      const second = await createDb({ dataDir });
      const { rows } = await second.query<{ name: string }>('SELECT name FROM rooms');
      await second.close();
      assert.deepEqual(rows, [{ name: 'Альфа' }]);
    } finally {
      await rm(dataDir, { recursive: true, force: true });
    }
  });
});
