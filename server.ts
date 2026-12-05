import { buildApp } from './src/app.ts';
import { checkContract, type OpenApiDoc } from './src/contract.ts';
import { createDb } from './src/db.ts';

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
  app.log.info(`Документация API: http://localhost:${port}/docs`);
  // Проверка контракта при старте: в dev сразу видно, какой маршрут остался неописанным.
  const problems = checkContract(app.swagger() as unknown as OpenApiDoc);
  if (problems.length) app.log.warn({ problems }, 'OpenAPI contract problems');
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
