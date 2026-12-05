import { hashPassword } from './auth/password.ts';
import type { Db } from './db/db.ts';
import { rooms, users } from './db/schema.ts';

/** Начальные данные для превью (npm run dev). Тесты от них не зависят. */
export async function seed(db: Db): Promise<void> {
  await db.insert(rooms).values([
    { name: 'Альфа', capacity: 4 },
    { name: 'Бета', capacity: 8 },
    { name: 'Гамма', capacity: 12 },
  ]).onConflictDoNothing();
  // Пароль каждого — «<имя>-pass», например anna@example.com / anna-pass.
  const people = [
    { email: 'admin@example.com', password: 'admin-pass', role: 'admin' as const },
    { email: 'anna@example.com', password: 'anna-pass', role: 'user' as const },
    { email: 'boris@example.com', password: 'boris-pass', role: 'user' as const },
  ];
  for (const { email, password, role } of people) {
    await db.insert(users).values({ email, role, passwordHash: await hashPassword(password) }).onConflictDoNothing();
  }
}
