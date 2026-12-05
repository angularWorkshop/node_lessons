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

/**
 * Применяет SQL-миграции из папки dir и возвращает имена применённых файлов по порядку.
 *
 * Журнал schema_migrations хранит имена уже применённых файлов: повторный запуск
 * применяет только новые. Порядок — по имени файла, поэтому номера с ведущими нулями:
 * 001_, 002_, … 010_ (без нулей «10_» встал бы раньше «2_»).
 */
export async function migrate(db: Db, dir: string): Promise<string[]> {
  await db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      name       text PRIMARY KEY,
      applied_at timestamptz NOT NULL DEFAULT now()
    );
  `);

  // readdir не обещает порядок — сортируем сами. Всё, что не .sql (README, заметки), пропускаем.
  const files = (await readdir(dir)).filter((f) => f.endsWith('.sql')).sort();
  const { rows } = await db.query<{ name: string }>('SELECT name FROM schema_migrations');
  const done = new Set(rows.map((r) => r.name));

  const applied: string[] = [];
  for (const file of files) {
    if (done.has(file)) continue;
    await db.exec(await readFile(join(dir, file), 'utf8'));
    // TODO: между exec и этой записью есть окно: упади процесс здесь — файл применён, а в журнале его нет.
    // TODO: ошибка базы улетает как есть — непонятно, какой файл сломан (нужна MigrationError).
    // TODO: правка уже применённого файла молча игнорируется — нужна контрольная сумма.
    await db.query('INSERT INTO schema_migrations (name) VALUES ($1)', [file]);
    applied.push(file);
  }
  return applied;
}
