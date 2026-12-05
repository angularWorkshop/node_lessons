import { describe, it, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createDb, type Db } from '../src/db.ts';
import { columns, expectPgError } from './pg.ts';

// Одна база на файл (старт PGlite ~0,7 с), между тестами — очистка таблицы.
let db: Db;
before(async () => {
  db = await createDb();
});
after(async () => {
  await db?.close();
});
beforeEach(async () => {
  await db.exec('TRUNCATE rooms RESTART IDENTITY');
});

const insert = (name: string, capacity: number) =>
  db.query<{ id: number }>('INSERT INTO rooms (name, capacity) VALUES ($1, $2) RETURNING id', [name, capacity]);

describe('схема rooms', () => {
  it('колонки id, name, capacity, equipment, created_at — именно в таком составе', async () => {
    const cols = await columns(db, 'rooms');
    assert.deepEqual(cols.map((c) => c.column_name), ['id', 'name', 'capacity', 'equipment', 'created_at']);
  });

  it('типы: integer, text, integer, text[], timestamptz', async () => {
    const cols = await columns(db, 'rooms');
    assert.deepEqual(
      cols.map((c) => c.udt_name),
      ['int4', 'text', 'int4', '_text', 'timestamptz'],
    );
  });

  it('все колонки NOT NULL', async () => {
    const cols = await columns(db, 'rooms');
    assert.ok(cols.length > 0, 'таблицы rooms нет');
    for (const c of cols) assert.equal(c.is_nullable, 'NO', `${c.column_name} должна быть NOT NULL`);
  });

  it('id — identity GENERATED ALWAYS и первичный ключ', async () => {
    const id = (await columns(db, 'rooms')).find((c) => c.column_name === 'id');
    assert.equal(id?.is_identity, 'YES');
    assert.equal(id?.identity_generation, 'ALWAYS');
    const { rows } = await db.query<{ column_name: string }>(
      `SELECT k.column_name
         FROM information_schema.table_constraints t
         JOIN information_schema.key_column_usage k USING (constraint_schema, constraint_name)
        WHERE t.table_name = 'rooms' AND t.constraint_type = 'PRIMARY KEY'`,
    );
    assert.deepEqual(rows.map((r) => r.column_name), ['id']);
  });
});

describe('поведение rooms', () => {
  it('id выдаёт база: 1, 2, 3 по порядку', async () => {
    const ids = [];
    for (const name of ['Альфа', 'Бета', 'Гамма']) ids.push((await insert(name, 4)).rows[0].id);
    assert.deepEqual(ids, [1, 2, 3]);
  });

  it('вставить id руками нельзя (GENERATED ALWAYS)', async () => {
    await expectPgError(db.query(`INSERT INTO rooms (id, name, capacity) VALUES (100, 'Альфа', 4)`), '428C9');
  });

  it('equipment по умолчанию — пустой массив, created_at — текущее время', async () => {
    const { rows } = await db.query<{ equipment: string[]; created_at: Date }>(
      `INSERT INTO rooms (name, capacity) VALUES ('Альфа', 4) RETURNING equipment, created_at`,
    );
    assert.deepEqual(rows[0].equipment, []);
    assert.ok(rows[0].created_at instanceof Date, 'created_at должна приходить как Date');
    assert.ok(Math.abs(Date.now() - rows[0].created_at.getTime()) < 60_000, 'created_at должна быть «сейчас»');
  });

  it('имя уникально: вторая «Альфа» — ошибка 23505', async () => {
    await insert('Альфа', 4);
    await expectPgError(insert('Альфа', 8), '23505', 'rooms_name_key');
  });

  it('вместимость от 1 до 1000: границы проходят, 0 и 1001 — ошибка 23514', async () => {
    await insert('Мини', 1);
    await insert('Зал', 1000);
    await expectPgError(insert('Пустая', 0), '23514', 'rooms_capacity_check');
    await expectPgError(insert('Стадион', 1001), '23514', 'rooms_capacity_check');
  });
});
