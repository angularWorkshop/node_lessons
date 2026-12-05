import type { Db } from './db.ts';

/** Пять комнат из S2 (topic-08). Их показывает демо; у тестов свои данные. */
export async function seed(db: Db): Promise<void> {
  await db.exec(`
    INSERT INTO rooms (name, capacity, equipment) VALUES
      ('Альфа',    4, '{tv}'),
      ('Бета',     8, '{projector,whiteboard}'),
      ('Гамма',   12, '{projector}'),
      ('Дельта',   8, '{whiteboard}'),
      ('Альфа-2', 20, '{projector,whiteboard,tv}');
  `);
}
