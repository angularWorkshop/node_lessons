import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { btree_gist } from '@electric-sql/pglite/contrib/btree_gist';
import { migrate } from './migrate.ts';

export type Db = PGlite;

export const MIGRATIONS_DIR = fileURLToPath(new URL('../migrations/', import.meta.url));

/**
 * Создаёт PGlite и применяет миграции проекта (src/migrate.ts).
 * Без dataDir база живёт в памяти и исчезает вместе с процессом — так делают тесты.
 * С dataDir база лежит на диске и переживает перезапуск — так работает npm run dev.
 * Расширение btree_gist понадобится для EXCLUDE-ограничения на пересечение броней (S4, topic-17).
 */
export async function createDb(options: { dataDir?: string } = {}): Promise<Db> {
  const db = new PGlite({ dataDir: options.dataDir, extensions: { btree_gist } });
  await db.waitReady;
  await migrate(db, MIGRATIONS_DIR);
  return db;
}
