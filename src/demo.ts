/**
 * Демо: свежая PGlite в памяти + миграции + пять комнат из seed.ts.
 *   npm run dev                                — пара примеров listRooms
 *   npm run dev -- "SELECT * FROM rooms"       — любой SQL на той же базе
 */
import { createDb } from './db.ts';
import { listRooms } from './rooms.ts';
import { seed } from './seed.ts';

const db = await createDb();
await seed(db);
const sql = process.argv.slice(2).join(' ').trim();

try {
  if (sql) {
    for (const r of await db.exec(sql)) if (r.rows.length) console.table(r.rows);
    console.log('OK');
  } else {
    console.log('listRooms({ minCapacity: 6, sort: "-capacity", limit: 2 })');
    console.dir(await listRooms(db, { minCapacity: 6, sort: '-capacity', limit: 2 }), { depth: 3 });
    console.log('listRooms({ q: "альф", equipment: ["tv"] })');
    console.dir(await listRooms(db, { q: 'альф', equipment: ['tv'] }), { depth: 3 });
  }
} catch (err) {
  const e = err as { code?: string; message: string };
  console.error(`Ошибка ${e.code ?? ''}: ${e.message}`);
  process.exitCode = 1;
} finally {
  await db.close();
}
