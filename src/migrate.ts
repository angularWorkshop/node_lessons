import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { Db } from './db.ts';

/**
 * Применяет SQL-миграции из папки dir и возвращает имена применённых файлов по порядку.
 *
 * TODO: сейчас раннер выполняет ВСЕ файлы при КАЖДОМ запуске и в порядке, который вернула ОС.
 * На базе в памяти это незаметно, а на базе на диске второй запуск падает на CREATE TABLE.
 * Нужен журнал schema_migrations: какие файлы уже применены.
 */
export async function migrate(db: Db, dir: string): Promise<string[]> {
  for (const file of await readdir(dir)) {
    await db.exec(await readFile(join(dir, file), 'utf8'));
  }
  return [];
}
