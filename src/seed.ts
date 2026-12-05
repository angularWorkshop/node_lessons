import type { Db } from './db/db.ts';
import { rooms, users } from './db/schema.ts';

/** Начальные данные для превью (npm run dev). Тесты от них не зависят. */
export async function seed(db: Db): Promise<void> {
  await db.insert(rooms).values([
    { name: 'Альфа', capacity: 4 },
    { name: 'Бета', capacity: 8 },
    { name: 'Гамма', capacity: 12 },
  ]).onConflictDoNothing();
  // Паролей пока нет: '!' не совпадёт ни с одним хэшем. Настоящие хэши появятся в теме 27.
  await db.insert(users).values([
    { email: 'admin@example.com', passwordHash: '!', role: 'admin' },
    { email: 'anna@example.com', passwordHash: '!' },
    { email: 'boris@example.com', passwordHash: '!' },
  ]).onConflictDoNothing();
}
