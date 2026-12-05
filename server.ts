import { buildApp } from './src/app.ts';
import { ConfigError, loadConfig } from './src/config.ts';
import { createDb } from './src/db.ts';

// Конфиг читается один раз при старте. Ошибка — сразу и со списком всех проблем (fail fast).
let config;
try {
  config = loadConfig();
} catch (err) {
  if (err instanceof ConfigError) {
    console.error(err.message);
    process.exit(1);
  }
  throw err;
}

// Живой сервер для превью StackBlitz и ручных curl. Тесты его не используют.
const db = await createDb(config.DATABASE_DIR);
await db.$client.exec(`
  INSERT INTO rooms (name, capacity) VALUES ('Альфа', 4), ('Бета', 8), ('Гамма', 12)
  ON CONFLICT (name) DO NOTHING;
`);

const app = buildApp(db, { logger: { level: config.LOG_LEVEL }, trustProxy: config.TRUST_PROXY });

try {
  await app.listen({ port: config.PORT, host: config.HOST });
} catch (err) {
  app.log.error(err);
  process.exit(1);
}

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, async () => {
    await app.close();
    await db.$client.close();
    process.exit(0);
  });
}
