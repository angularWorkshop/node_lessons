/**
 * Демо: свежая PGlite + миграции + комнаты, пользователи и брони из seed.ts.
 *   npm run dev                                   — пробуем забронировать занятое время
 *   npm run dev -- "SELECT * FROM bookings"       — любой SQL
 */
import { createDb } from './db.ts';
import { createBooking } from './bookings.ts';
import { seed } from './seed.ts';

const db = await createDb();
await seed(db);
const sql = process.argv.slice(2).join(' ').trim();

const show = async (label: string, action: () => Promise<unknown>) => {
  try {
    console.log(label, '→', await action());
  } catch (err) {
    const e = err as { name?: string; status?: number; code?: string; message: string; details?: unknown };
    console.log(label, '→', { name: e.name, status: e.status, code: e.code, message: e.message, details: e.details });
  }
};

try {
  if (sql) {
    for (const r of await db.exec(sql)) if (r.rows.length) console.table(r.rows);
    console.log('OK');
  } else {
    const slot = (start: string, end: string) => ({ startsAt: `2026-12-01T${start}Z`, endsAt: `2026-12-01T${end}Z` });
    await show('Альфа 09:30–10:30 (занято Планёркой)', () => createBooking(db, { roomId: 1, userId: 3, title: 'Синк', ...slot('09:30', '10:30') }));
    await show('Альфа 10:00–11:00 (стык с соседями)', () => createBooking(db, { roomId: 1, userId: 3, title: 'Синк', ...slot('10:00', '11:00') }));
    await show('Гамма 09:30–10:30 (другая комната)', () => createBooking(db, { roomId: 3, userId: 3, title: 'Синк', ...slot('09:30', '10:30') }));
  }
} catch (err) {
  const e = err as { code?: string; message: string };
  console.error(`Ошибка ${e.code ?? ''}: ${e.message}`);
  process.exitCode = 1;
} finally {
  await db.close();
}
