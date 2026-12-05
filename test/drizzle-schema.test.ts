import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { is } from 'drizzle-orm';
import { getTableConfig, PgTable } from 'drizzle-orm/pg-core';
import { drizzle } from 'drizzle-orm/pglite';
import { createDb, type Db } from '../src/db.ts';
import * as schemaModule from '../src/schema.ts';

// Таблицы берём из модуля по имени: так тесты компилируются и на стартовом коде, где схема не дописана.
const schema = schemaModule as unknown as Record<string, unknown>;
function table(name: string): PgTable {
  const t = schema[name];
  assert.ok(is(t, PgTable), `src/schema.ts должен экспортировать таблицу ${name}`);
  return t;
}
const TABLES = { rooms: 'rooms', users: 'users', bookings: 'bookings', bookingAttendees: 'booking_attendees' } as const;

let db: Db;
before(async () => {
  db = await createDb(); // настоящая схема — из migrations/*.sql
});
after(async () => {
  await db.close();
});

interface DbColumn {
  column_name: string;
  is_nullable: 'YES' | 'NO';
  data_type: string;
}
const dbColumns = async (tableName: string) =>
  (
    await db.query<DbColumn>(
      'SELECT column_name, is_nullable, data_type FROM information_schema.columns WHERE table_name = $1 ORDER BY column_name',
      [tableName],
    )
  ).rows;
const codeColumns = (exportName: string) =>
  getTableConfig(table(exportName)).columns.sort((a, b) => a.name.localeCompare(b.name));

describe('src/schema.ts совпадает с базой', () => {
  it('экспортирует rooms, users, bookings и bookingAttendees с правильными именами таблиц', () => {
    for (const [exportName, tableName] of Object.entries(TABLES)) {
      assert.equal(getTableConfig(table(exportName)).name, tableName);
    }
  });

  it('колонки: те же имена, что в базе', async () => {
    for (const [exportName, tableName] of Object.entries(TABLES)) {
      assert.deepEqual(
        codeColumns(exportName).map((c) => c.name),
        (await dbColumns(tableName)).map((c) => c.column_name),
        `колонки ${tableName}`,
      );
    }
  });

  it('NOT NULL и типы колонок совпадают с базой', async () => {
    for (const [exportName, tableName] of Object.entries(TABLES)) {
      const inDb = new Map((await dbColumns(tableName)).map((c) => [c.column_name, c]));
      for (const col of codeColumns(exportName)) {
        const real = inDb.get(col.name);
        assert.ok(real, `в базе нет колонки ${tableName}.${col.name}`);
        assert.equal(col.notNull, real.is_nullable === 'NO', `NOT NULL у ${tableName}.${col.name}`);
        // serial в базе — это integer со значением по умолчанию из последовательности
        assert.equal(col.getSQLType().replace(/^serial$/, 'integer'), real.data_type, `тип ${tableName}.${col.name}`);
      }
    }
  });

  it('внешние ключи: bookings → rooms и users, booking_attendees → bookings с ON DELETE CASCADE', () => {
    const fks = (exportName: string) =>
      getTableConfig(table(exportName)).foreignKeys.map((fk) => {
        const ref = fk.reference();
        return {
          from: ref.columns.map((c) => c.name),
          to: `${getTableConfig(ref.foreignTable).name}(${ref.foreignColumns.map((c) => c.name).join(', ')})`,
          onDelete: fk.onDelete ?? 'no action',
        };
      });
    assert.deepEqual(
      fks('bookings').sort((a, b) => a.to.localeCompare(b.to)),
      [
        { from: ['room_id'], to: 'rooms(id)', onDelete: 'no action' },
        { from: ['user_id'], to: 'users(id)', onDelete: 'no action' },
      ],
    );
    assert.deepEqual(fks('bookingAttendees'), [{ from: ['booking_id'], to: 'bookings(id)', onDelete: 'cascade' }]);
  });

  it('у booking_attendees составной первичный ключ (booking_id, email)', () => {
    const pks = getTableConfig(table('bookingAttendees')).primaryKeys;
    assert.equal(pks.length, 1);
    assert.deepEqual(
      pks[0]!.columns.map((c) => c.name),
      ['booking_id', 'email'],
    );
  });
});

describe('запросы через Drizzle', () => {
  it('select отдаёт camelCase-поля и Date для timestamptz', async () => {
    await db.exec(`
      INSERT INTO rooms (name, capacity) VALUES ('Альфа', 6);
      INSERT INTO users (email, role) VALUES ('admin@example.com', 'admin'), ('anna@example.com', 'user');
      INSERT INTO bookings (room_id, user_id, title, starts_at, ends_at)
        VALUES (1, 2, 'Планёрка', '2026-12-07T09:00:00Z', '2026-12-07T10:00:00Z');
    `);
    const orm = drizzle(db, { schema: schemaModule });
    const rows = await orm.select().from(table('bookings'));
    assert.deepEqual(rows, [
      {
        id: 1,
        roomId: 1,
        userId: 2,
        title: 'Планёрка',
        startsAt: new Date('2026-12-07T09:00:00Z'),
        endsAt: new Date('2026-12-07T10:00:00Z'),
      },
    ]);
  });

  it('insert … returning с участником брони', async () => {
    const orm = drizzle(db, { schema: schemaModule });
    const values = { bookingId: 1, email: 'anna@example.com' } as Record<string, unknown>;
    const rows = await orm.insert(table('bookingAttendees')).values(values).returning();
    assert.deepEqual(rows, [{ bookingId: 1, email: 'anna@example.com' }]);
  });
});
