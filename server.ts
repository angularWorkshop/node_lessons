import { buildApp } from './src/app.ts';
import { createDb } from './src/db.ts';
import { createRepos } from './src/repos.ts';

// Живой сервер для превью StackBlitz и ручных curl. Тесты его не используют.
// База на диске (папка data/): перезапусти сервер — данные и журнал миграций останутся.
const db = await createDb({ dataDir: process.env.DATA_DIR ?? './data' });
await db.exec(`
  INSERT INTO rooms (name, capacity) VALUES ('Альфа', 4), ('Бета', 8), ('Гамма', 12), ('O''Neil Hall', 6)
  ON CONFLICT (name) DO NOTHING;
  INSERT INTO users (email, role) VALUES
    ('admin@example.com', 'admin'), ('anna@example.com', 'user'), ('boris@example.com', 'user')
  ON CONFLICT DO NOTHING;
`);
// Немного броней для превью пагинации: GET /bookings?limit=3
const { rows } = await db.query<{ n: number }>('SELECT count(*)::int AS n FROM bookings');
if (rows[0]!.n === 0) {
  for (let i = 0; i < 12; i++) {
    const start = new Date(Date.UTC(2026, 11, 7 + Math.floor(i / 4), 9 + (i % 4) * 2));
    await db.query("INSERT INTO bookings (room_id, user_id, title, starts_at, ends_at) VALUES ($1, (SELECT id FROM users WHERE email = 'anna@example.com'), $2, $3, $4)", [
      1 + (i % 2),
      `Встреча ${i + 1}`,
      start,
      new Date(start.getTime() + 60 * 60 * 1000),
    ]);
  }
}

// Здесь — «корень сборки»: настоящая база и настоящий репозиторий.
const app = buildApp(createRepos(db), { logger: true });
const port = Number(process.env.PORT ?? 3000);

try {
  await app.listen({ port, host: '0.0.0.0' });
} catch (err) {
  app.log.error(err);
  process.exit(1);
}

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, async () => {
    await app.close();
    await db.close();
    process.exit(0);
  });
}
