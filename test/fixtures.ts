import type { Db } from '../src/db.ts';

/** Пять комнат из S2, три пользователя (как в S8) и шесть броней на 1–2 декабря 2026 (UTC). Тестовые данные (копия src/seed.ts, чтобы тесты не зависели от демо). */
export async function loadFixtures(db: Db): Promise<void> {
  await db.exec(`
    INSERT INTO rooms (name, capacity, equipment) VALUES
      ('Альфа',    4, '{tv}'),
      ('Бета',     8, '{projector,whiteboard}'),
      ('Гамма',   12, '{projector}'),
      ('Дельта',   8, '{whiteboard}'),
      ('Альфа-2', 20, '{projector,whiteboard,tv}');

    INSERT INTO users (email, role) VALUES
      ('admin@example.com', 'admin'),
      ('anna@example.com',  'user'),
      ('boris@example.com', 'user');

    INSERT INTO bookings (room_id, user_id, title, starts_at, ends_at) VALUES
      (1, 2, 'Планёрка',      '2026-12-01T09:00Z', '2026-12-01T10:00Z'),
      (2, 3, 'Ретро',         '2026-12-01T10:00Z', '2026-12-01T11:30Z'),
      (1, 3, 'Созвон',        '2026-12-01T11:00Z', '2026-12-01T11:30Z'),
      (3, 2, 'Демо',          '2026-12-02T14:00Z', '2026-12-02T16:00Z'),
      (2, 1, 'Собеседование', '2026-12-02T09:00Z', '2026-12-02T10:00Z'),
      (1, 2, 'Планёрка',      '2026-12-02T09:00Z', '2026-12-02T10:00Z');
  `);
}
