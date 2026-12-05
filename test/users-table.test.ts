import { describe, it, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createDb, type Db } from '../src/db.ts';
import { columns, expectPgError } from './pg.ts';

let db: Db;
before(async () => {
  db = await createDb();
});
after(async () => {
  await db?.close();
});
beforeEach(async () => {
  await db.exec('TRUNCATE users RESTART IDENTITY');
});

const insert = (email: string, role?: string) =>
  role === undefined
    ? db.query<{ id: number; email: string; role: string }>('INSERT INTO users (email) VALUES ($1) RETURNING id, email, role', [email])
    : db.query<{ id: number; email: string; role: string }>('INSERT INTO users (email, role) VALUES ($1, $2) RETURNING id, email, role', [email, role]);

describe('схема users', () => {
  it('колонки id, email, role, created_at, все NOT NULL, id — identity', async () => {
    const cols = await columns(db, 'users');
    assert.deepEqual(cols.map((c) => `${c.column_name}:${c.udt_name}`), ['id:int4', 'email:text', 'role:text', 'created_at:timestamptz']);
    for (const c of cols) assert.equal(c.is_nullable, 'NO', `${c.column_name} должна быть NOT NULL`);
    assert.equal(cols[0].is_identity, 'YES');
  });
});

describe('роли', () => {
  it('по умолчанию роль — user', async () => {
    const { rows } = await insert('anna@example.com');
    assert.equal(rows[0].role, 'user');
  });

  it('admin допустим, любая другая роль — ошибка 23514', async () => {
    const { rows } = await insert('admin@example.com', 'admin');
    assert.equal(rows[0].role, 'admin');
    await expectPgError(insert('root@example.com', 'superuser'), '23514', 'users_role_check');
    await expectPgError(insert('boss@example.com', 'Admin'), '23514', 'users_role_check');
  });
});

describe('email', () => {
  it('без «@» — ошибка 23514', async () => {
    await expectPgError(insert('anna.example.com'), '23514', 'users_email_check');
    await expectPgError(insert('@example.com'), '23514', 'users_email_check');
  });

  it('тот же адрес второй раз — ошибка 23505', async () => {
    await insert('anna@example.com');
    await expectPgError(insert('anna@example.com'), '23505', 'users_email_lower_key');
  });

  it('уникальность без учёта регистра: Anna@Example.COM после anna@example.com — 23505', async () => {
    await insert('anna@example.com');
    await expectPgError(insert('Anna@Example.COM'), '23505', 'users_email_lower_key');
  });

  it('email хранится как ввели, а найти его можно через lower()', async () => {
    await insert('Boris@Example.com');
    const { rows } = await db.query<{ email: string }>('SELECT email FROM users WHERE lower(email) = lower($1)', ['boris@EXAMPLE.com']);
    assert.deepEqual(rows, [{ email: 'Boris@Example.com' }]);
  });
});
