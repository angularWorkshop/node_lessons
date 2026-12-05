import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { Db } from './db.ts';

/** Ошибка применения миграции: в file — имя файла, в cause — исходная ошибка базы. */
export class MigrationError extends Error {
  constructor(
    readonly file: string,
    message: string,
    options?: { cause?: unknown },
  ) {
    super(`Migration ${file}: ${message}`, options);
    this.name = 'MigrationError';
  }
}

/** sha256 текста миграции. \r\n → \n: иначе git на Windows «изменит» файл, не трогая SQL. */
const checksum = (sql: string) => createHash('sha256').update(sql.replace(/\r\n/g, '\n')).digest('hex');

/**
 * Применяет SQL-миграции из папки dir и возвращает имена применённых файлов по порядку.
 *
 * - Журнал schema_migrations: повторный запуск применяет только новые файлы.
 * - Каждый файл и запись о нём — ОДНА транзакция: либо оба, либо ничего.
 * - Упавший файл → MigrationError с его именем; следующие файлы не трогаем.
 * - Применённый файл нельзя править: checksum не совпал → ошибка до применения новых.
 */
export async function migrate(db: Db, dir: string): Promise<string[]> {
  await db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      name       text PRIMARY KEY,
      checksum   text NOT NULL,
      applied_at timestamptz NOT NULL DEFAULT now()
    );
  `);

  const files = (await readdir(dir)).filter((f) => f.endsWith('.sql')).sort();
  const { rows } = await db.query<{ name: string; checksum: string }>('SELECT name, checksum FROM schema_migrations');
  const done = new Map(rows.map((r) => [r.name, r.checksum]));

  // Сначала сверяем всё, потом применяем: правка старой миграции останавливает запуск целиком.
  const pending: Array<{ file: string; sql: string; sum: string }> = [];
  for (const file of files) {
    const sql = await readFile(join(dir, file), 'utf8');
    const sum = checksum(sql);
    if (!done.has(file)) pending.push({ file, sql, sum });
    else if (done.get(file) !== sum) {
      throw new MigrationError(file, 'file was changed after it had been applied; add a new migration instead');
    }
  }

  const applied: string[] = [];
  for (const { file, sql, sum } of pending) {
    try {
      // Внутри — только tx: запрос через db ушёл бы мимо транзакции (а в PGlite ещё и зависнет,
      // дожидаясь её конца).
      await db.transaction(async (tx) => {
        await tx.exec(sql);
        await tx.query('INSERT INTO schema_migrations (name, checksum) VALUES ($1, $2)', [file, sum]);
      });
    } catch (err) {
      throw new MigrationError(file, err instanceof Error ? err.message : String(err), { cause: err });
    }
    applied.push(file);
  }
  return applied;
}
