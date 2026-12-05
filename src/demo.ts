/**
 * Демо: свежая PGlite + миграции + пять комнат. Показывает, во что превращаются ошибки ограничений.
 *   npm run dev                                         — примеры ошибок
 *   npm run dev -- "INSERT INTO rooms (name, capacity) VALUES ('Альфа', 4)"   — любой SQL
 */
import { createDb } from './db.ts';
import { createRoom, updateRoom } from './rooms.ts';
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
    await show('createRoom «Альфа» ещё раз', () => createRoom(db, { name: 'Альфа', capacity: 4 }));
    await show('createRoom с capacity 0', () => createRoom(db, { name: 'Пустая', capacity: 0 }));
    await show('updateRoom(1, { capacity: 5000 })', () => updateRoom(db, 1, { capacity: 5000 }));
  }
} catch (err) {
  const e = err as { code?: string; message: string };
  console.error(`Ошибка ${e.code ?? ''}: ${e.message}`);
  process.exitCode = 1;
} finally {
  await db.close();
}
