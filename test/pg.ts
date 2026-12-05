import assert from 'node:assert/strict';
import type { Db } from '../src/db.ts';

/** Ошибка Postgres, как её отдаёт PGlite: SQLSTATE в code, имя ограничения в constraint. */
export interface PgError extends Error {
  code?: string;
  constraint?: string;
  column?: string;
}

/** Ждём, что запрос упадёт с нужным SQLSTATE (и, если указано, на нужном ограничении). */
export async function expectPgError(promise: Promise<unknown>, code: string, constraint?: string): Promise<void> {
  await assert.rejects(promise, (err: PgError) => {
    assert.equal(err.code, code, `ожидали код ${code}, получили ${err.code ?? '—'}: ${err.message}`);
    if (constraint) assert.equal(err.constraint, constraint, `ожидали ограничение ${constraint}, получили ${err.constraint ?? '—'}`);
    return true;
  });
}

export interface ColumnInfo {
  column_name: string;
  data_type: string;
  udt_name: string;
  is_nullable: 'YES' | 'NO';
  column_default: string | null;
  is_identity: 'YES' | 'NO';
  identity_generation: string | null;
}

/** Колонки таблицы из information_schema в порядке объявления. */
export async function columns(db: Db, table: string): Promise<ColumnInfo[]> {
  const { rows } = await db.query<ColumnInfo>(
    `SELECT column_name, data_type, udt_name, is_nullable, column_default, is_identity, identity_generation
       FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = $1
      ORDER BY ordinal_position`,
    [table],
  );
  return rows;
}
