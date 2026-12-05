/**
 * Демо: поднимает PGlite в памяти, применяет migrations/*.sql и показывает схему.
 *   npm run dev                                   — колонки всех таблиц
 *   npm run dev -- "INSERT INTO rooms (name, capacity) VALUES ('Альфа', 4) RETURNING *"
 */
import { createDb } from './db.ts';

const db = await createDb();
const sql = process.argv.slice(2).join(' ').trim();

try {
  if (sql) {
    const results = await db.exec(sql);
    for (const r of results) if (r.rows.length) console.table(r.rows);
    console.log('OK');
  } else {
    const { rows } = await db.query(
      `SELECT table_name, column_name, data_type, is_nullable, column_default, is_identity
         FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name <> 'schema_migrations'
        ORDER BY table_name, ordinal_position`,
    );
    console.table(rows);
  }
} catch (err) {
  const e = err as { code?: string; message: string };
  console.error(`Ошибка ${e.code ?? ''}: ${e.message}`);
  process.exitCode = 1;
} finally {
  await db.close();
}
