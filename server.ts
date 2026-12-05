import { buildApp } from './src/app.ts';
import { createDb } from './src/db.ts';
import { createShutdown } from './src/lifecycle.ts';

// Живой сервер для превью StackBlitz и ручных curl. Тесты его не используют.
const db = await createDb(process.env.DATABASE_DIR);
await db.$client.exec(`
  INSERT INTO rooms (name, capacity) VALUES ('Альфа', 4), ('Бета', 8), ('Гамма', 12)
  ON CONFLICT (name) DO NOTHING;
`);

const app = buildApp(db, { logger: true });
const port = Number(process.env.PORT ?? 3000);

try {
  await app.listen({ port, host: '0.0.0.0' });
} catch (err) {
  app.log.error(err);
  process.exit(1);
}

// База закрывается в onClose приложения — здесь только сигналы.
const shutdown = createShutdown({ app, timeoutMs: 10_000 });
for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => void shutdown(signal));
}
