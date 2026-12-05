import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { btree_gist } from '@electric-sql/pglite/contrib/btree_gist';

export type Db = PGlite;

const MIGRATIONS_DIR = fileURLToPath(new URL('../migrations/', import.meta.url));

/**
 * Создаёт PGlite и применяет migrations/*.sql по алфавиту.
 * Без dataDir база живёт в памяти и исчезает вместе с процессом — так делают тесты.
 * Расширение btree_gist понадобится для EXCLUDE-ограничения на пересечение броней (S4, topic-17).
 */
export async function createDb(options: { dataDir?: string } = {}): Promise<Db> {
  const db = new PGlite({ dataDir: options.dataDir, extensions: { btree_gist } });
  await db.waitReady;
  // Упрощённо: база в памяти всегда свежая, поэтому просто выполняем файлы по порядку.
  // Настоящий раннер миграций с журналом ты напишешь в topic-22.
  const files = (await readdir(MIGRATIONS_DIR)).filter((f) => f.endsWith('.sql')).sort();
  for (const file of files) {
    await db.exec(await readFile(join(MIGRATIONS_DIR, file), 'utf8'));
  }
  return db;
}
