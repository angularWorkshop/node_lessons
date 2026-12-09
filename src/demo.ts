/**
 * Демо: свежая PGlite + миграции + комнаты, пользователи и брони из seed.ts.
 *   npm run dev                                   — брони, комнаты без броней, свободные комнаты
 *   npm run dev -- "SELECT * FROM bookings"       — любой SQL
 */
import { createDb } from './db.ts';
import { freeRooms, listBookings, roomsNeverBooked } from './reports.ts';
import { seed } from './seed.ts';

const db = await createDb();
await seed(db);
const sql = process.argv.slice(2).join(' ').trim();

try {
  if (sql) {
    for (const r of await db.exec(sql)) if (r.rows.length) console.table(r.rows);
    console.log('OK');
  } else {
    console.log('listBookings()');
    console.table(await listBookings(db));
    console.log('roomsNeverBooked()');
    console.table(await roomsNeverBooked(db));
    console.log('freeRooms(1 дек 09:30–10:30)');
    console.table(await freeRooms(db, new Date('2026-12-01T09:30Z'), new Date('2026-12-01T10:30Z')));
  }
} catch (err) {
  const e = err as { code?: string; message: string };
  console.error(`Ошибка ${e.code ?? ''}: ${e.message}`);
  process.exitCode = 1;
} finally {
  await db.close();
}
