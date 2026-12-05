import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { btree_gist } from '@electric-sql/pglite/contrib/btree_gist';
import { drizzle, type PgliteDatabase } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import * as schema from './schema.ts';

export type Db = PGlite;

/** Миграции сгенерированы drizzle-kit из src/schema.ts (+ одна custom с EXCLUDE) и лежат в репо. */
export const MIGRATIONS_FOLDER = fileURLToPath(new URL('../drizzle/', import.meta.url));

/** Drizzle поверх той же PGlite: одна база — два способа с ней говорить (сырой SQL и Drizzle). */
export type Orm = PgliteDatabase<typeof schema>;
export const createOrm = (db: Db): Orm => drizzle(db, { schema });

/**
 * Создаёт PGlite и применяет миграции Drizzle из drizzle/.
 * Учёт применённых — в таблице drizzle.__drizzle_migrations (хэш файла + время из _journal.json):
 * повторный запуск применяет только новые, как наш раннер из topic-22.
 * Без dataDir база живёт в памяти, с dataDir — на диске.
 * Расширение btree_gist нужно для EXCLUDE-ограничения (drizzle/0001_no_overlap.sql).
 */
export async function createDb(options: { dataDir?: string } = {}): Promise<Db> {
  const db = new PGlite({ dataDir: options.dataDir, extensions: { btree_gist } });
  await db.waitReady;
  await migrate(createOrm(db), { migrationsFolder: MIGRATIONS_FOLDER });
  return db;
}
