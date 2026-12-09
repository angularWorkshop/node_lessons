import type { Db } from './db.ts';

/** Пять комнат из S2 и три пользователя (как в S8). Только для демо: у тестов свои данные. */
export async function seed(db: Db): Promise<void> {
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
  `);
}
