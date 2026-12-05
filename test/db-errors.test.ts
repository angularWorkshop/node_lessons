import { describe, it, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createDb, type Db } from '../src/db.ts';
import { AppError, mapDbError } from '../src/errors.ts';
import { createRoom, updateRoom } from '../src/rooms.ts';

let db: Db;
before(async () => {
  db = await createDb();
});
after(async () => {
  await db?.close();
});
beforeEach(async () => {
  await db.exec(`TRUNCATE rooms RESTART IDENTITY; INSERT INTO rooms (name, capacity) VALUES ('Альфа', 4), ('Бета', 8);`);
});

/** Ждём AppError с нужным статусом и кодом, возвращаем её для доп. проверок. */
async function expectAppError(promise: Promise<unknown>, status: number, code: string): Promise<AppError> {
  try {
    await promise;
  } catch (err) {
    assert.ok(err instanceof AppError, `ожидали AppError, получили ${(err as Error)?.constructor?.name}: ${(err as Error)?.message}`);
    assert.equal(err.status, status);
    assert.equal(err.code, code);
    return err;
  }
  assert.fail('запрос должен был упасть');
}

describe('уникальность → 409', () => {
  it('createRoom с занятым именем — 409 CONFLICT, details.constraint = rooms_name_key', async () => {
    const err = await expectAppError(createRoom(db, { name: 'Альфа', capacity: 6 }), 409, 'CONFLICT');
    assert.deepEqual(err.details, { constraint: 'rooms_name_key' });
  });

  it('updateRoom на занятое имя — тоже 409', async () => {
    await expectAppError(updateRoom(db, 2, { name: 'Альфа' }), 409, 'CONFLICT');
  });
});

describe('CHECK и NOT NULL → 400', () => {
  it('createRoom с capacity 0 — 400 VALIDATION, details.constraint = rooms_capacity_check', async () => {
    const err = await expectAppError(createRoom(db, { name: 'Пустая', capacity: 0 }), 400, 'VALIDATION');
    assert.deepEqual(err.details, { constraint: 'rooms_capacity_check' });
  });

  it('updateRoom с capacity 5000 — 400 VALIDATION', async () => {
    await expectAppError(updateRoom(db, 1, { capacity: 5000 }), 400, 'VALIDATION');
  });

  it('name = null — 400 VALIDATION, details.column = name', async () => {
    const err = await expectAppError(createRoom(db, { name: null as unknown as string, capacity: 4 }), 400, 'VALIDATION');
    assert.deepEqual(err.details, { column: 'name' });
  });
});

describe('что не утекает и что не трогаем', () => {
  it('в message нет ни значения, ни SQL, а исходная ошибка лежит в cause', async () => {
    const err = await expectAppError(createRoom(db, { name: 'Альфа', capacity: 6 }), 409, 'CONFLICT');
    assert.doesNotMatch(err.message, /Альфа|Key \(|INSERT|rooms_name_key/);
    assert.equal((err.cause as { code?: string })?.code, '23505');
  });

  it('ошибка не из базы возвращается как есть', () => {
    const original = new TypeError('boom');
    assert.equal(mapDbError(original), original);
    assert.equal(mapDbError('строка'), 'строка');
  });

  it('ошибка базы с другим кодом (22P02 — неверный формат числа) возвращается как есть', async () => {
    const err = await db.query(`SELECT 'abc'::int`).catch((e: unknown) => e);
    assert.equal((err as { code?: string }).code, '22P02');
    assert.equal(mapDbError(err), err);
  });
});
