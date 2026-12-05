import type { Db } from './db.ts';

/** Демо-данные (как test/bulk.ts).
 * Объём, на котором планировщику есть смысл выбирать индекс:
 * 20 комнат, 2000 пользователей, 20 000 броней без пересечений (по часу на комнату подряд).
 * В конце ANALYZE — свежая статистика для планировщика.
 */
export async function seed(db: Db): Promise<void> {
  await db.exec(`
    INSERT INTO rooms (name, capacity)
      SELECT 'Комната ' || g, 4 + g % 10 FROM generate_series(1, 20) g;

    INSERT INTO users (email, role)
      SELECT 'user' || g || '@example.com', CASE WHEN g = 1 THEN 'admin' ELSE 'user' END
        FROM generate_series(1, 2000) g;

    INSERT INTO bookings (room_id, user_id, title, starts_at, ends_at)
      SELECT 1 + g % 20,
             CASE WHEN g % 10 = 0 THEN 1 ELSE 2 + (g * 7) % 1999 END,
             'Встреча ' || g,
             timestamptz '2026-01-01T00:00Z' + (g / 20) * interval '1 hour',
             timestamptz '2026-01-01T00:00Z' + (g / 20) * interval '1 hour' + interval '50 minutes'
        FROM generate_series(0, 19999) g;

    ANALYZE;
  `);
}
