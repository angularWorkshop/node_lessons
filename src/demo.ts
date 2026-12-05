/**
 * Демо: свежая PGlite + миграции + комнаты, пользователи и брони из seed.ts.
 *   npm run dev                                   — загрузка комнат по дням
 *   npm run dev -- "SELECT count(*) FROM bookings" — любой SQL
 */
import { createDb } from './db.ts';
import { seed } from './seed.ts';
import { dailyLoad } from './stats.ts';

const db = await createDb();
await seed(db);
const sql = process.argv.slice(2).join(' ').trim();

try {
  if (sql) {
    for (const r of await db.exec(sql)) if (r.rows.length) console.table(r.rows);
    console.log('OK');
  } else {
    console.log('dailyLoad(1–2 декабря)');
    console.table(await dailyLoad(db, new Date('2026-12-01T00:00Z'), new Date('2026-12-03T00:00Z')));
  }
} catch (err) {
  const e = err as { code?: string; message: string };
  console.error(`Ошибка ${e.code ?? ''}: ${e.message}`);
  process.exitCode = 1;
} finally {
  await db.close();
}
