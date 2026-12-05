import { buildApp } from './src/app.ts';
import { createDb } from './src/db.ts';
import { RoomsRepository } from './src/rooms.repository.ts';

// Живой сервер для превью StackBlitz и ручных curl. Тесты его не используют.
// База на диске (папка data/): перезапусти сервер — данные и журнал миграций останутся.
const db = await createDb({ dataDir: process.env.DATA_DIR ?? './data' });
await db.exec(`
  INSERT INTO rooms (name, capacity) VALUES ('Альфа', 4), ('Бета', 8), ('Гамма', 12), ('O''Neil Hall', 6)
  ON CONFLICT (name) DO NOTHING;
`);

// Здесь — «корень сборки»: настоящая база и настоящий репозиторий.
const app = buildApp({ roomsRepo: new RoomsRepository(db) }, { logger: true });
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
