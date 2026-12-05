import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

export type Db = PGlite;

/** Токен соединения с БД: PGlite — не наш класс, внедряем по токену. */
export const DB = Symbol('DB');

const MIGRATIONS_DIR = fileURLToPath(new URL('../../migrations/', import.meta.url));

/** PGlite в памяти + migrations/*.sql по алфавиту. Асинхронная — WASM надо дождаться. */
export async function createDb(): Promise<Db> {
  const db = new PGlite();
  await db.waitReady;
  for (const file of (await readdir(MIGRATIONS_DIR)).filter((f) => f.endsWith('.sql')).sort()) {
    await db.exec(await readFile(join(MIGRATIONS_DIR, file), 'utf8'));
  }
  return db;
}
