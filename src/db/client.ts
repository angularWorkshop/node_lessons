import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { btree_gist } from '@electric-sql/pglite/contrib/btree_gist';
import { drizzle, type PgliteDatabase } from 'drizzle-orm/pglite';
import * as schema from './schema.ts';

export type Db = PgliteDatabase<typeof schema> & { $client: PGlite };

const MIGRATIONS_DIR = fileURLToPath(new URL('../../migrations/', import.meta.url));

/**
 * PGlite (в памяти или в папке dataDir) + migrations/*.sql + Drizzle поверх.
 * Миграции — мини-раннер из S5: учёт в schema_migrations, одна транзакция на файл,
 * повторный старт на той же базе ничего не применяет второй раз.
 */
export async function createDb(dataDir?: string): Promise<Db> {
  const client = new PGlite({ dataDir, extensions: { btree_gist } });
  await client.waitReady;
  await migrate(client);
  return drizzle(client, { schema }) as Db;
}

export async function migrate(client: PGlite): Promise<string[]> {
  await client.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      name       text PRIMARY KEY,
      applied_at timestamptz NOT NULL DEFAULT now()
    );
  `);
  const { rows } = await client.query<{ name: string }>('SELECT name FROM schema_migrations');
  const done = new Set(rows.map((r) => r.name));
  const applied: string[] = [];
  for (const file of (await readdir(MIGRATIONS_DIR)).filter((f) => f.endsWith('.sql')).sort()) {
    if (done.has(file)) continue;
    const sql = await readFile(join(MIGRATIONS_DIR, file), 'utf8');
    await client.transaction(async (tx) => {
      await tx.exec(sql);
      await tx.query('INSERT INTO schema_migrations (name) VALUES ($1)', [file]);
    });
    applied.push(file);
  }
  return applied;
}

/** Код ошибки Postgres: Drizzle заворачивает ошибку драйвера в DrizzleQueryError (cause). */
export function pgCode(err: unknown): string | undefined {
  const e = err as { code?: unknown; cause?: { code?: unknown } };
  const code = typeof e?.code === 'string' ? e.code : e?.cause?.code;
  return typeof code === 'string' ? code : undefined;
}
