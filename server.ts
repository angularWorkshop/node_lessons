import { buildApp } from './src/app.ts';
import { createDb } from './src/db/db.ts';
import { seed } from './src/seed.ts';

// Живой сервер для превью StackBlitz и ручных curl. Тесты его не используют.
const db = await createDb();
await seed(db);

const app = buildApp(db, { logger: true });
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
    await db.$client.close();
    process.exit(0);
  });
}
