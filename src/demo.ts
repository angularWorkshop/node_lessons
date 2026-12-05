/**
 * Демо: свежая PGlite + миграции + 20 000 броней из seed.ts. Печатает планы запросов.
 *   npm run dev                                              — несколько показательных планов
 *   npm run dev -- "SELECT * FROM bookings WHERE user_id = 5" — план твоего запроса
 */
import { createDb } from './db.ts';
import { explain } from './explain.ts';
import { seed } from './seed.ts';

const db = await createDb();
await seed(db);
const arg = process.argv.slice(2).join(' ').trim();

const show = async (sql: string) => {
  console.log(`\n${sql}`);
  const { rows } = await db.query<{ 'QUERY PLAN': string }>(`EXPLAIN ${sql}`);
  for (const r of rows) console.log('  ' + r['QUERY PLAN']);
  console.log('  →', await explain(db, sql));
};

try {
  if (arg) {
    await show(arg);
  } else {
    await show('SELECT * FROM bookings WHERE id = 42');
    await show(`SELECT * FROM bookings WHERE title = 'Встреча 42'`);
    await show('SELECT * FROM bookings WHERE user_id = 5');
    await show(`SELECT id FROM users WHERE lower(email) = 'user5@example.com'`);
  }
} catch (err) {
  const e = err as { code?: string; message: string };
  console.error(`Ошибка ${e.code ?? ''}: ${e.message}`);
  process.exitCode = 1;
} finally {
  await db.close();
}
