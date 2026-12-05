import { buildApp } from './src/app.ts';

// Живой сервер для превью и ручных curl. Тесты его не используют.
const app = await buildApp({
  dataDir: process.env.DATA_DIR ?? './data',
  jwtSecret: process.env.JWT_SECRET,
  admin: { email: process.env.ADMIN_EMAIL ?? 'admin@example.com', password: process.env.ADMIN_PASSWORD ?? 'admin-pass-123' },
  logger: true,
});

try {
  await app.listen({ port: Number(process.env.PORT ?? 3000), host: '0.0.0.0' });
} catch (err) {
  app.log.error(err);
  process.exit(1);
}

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, async () => {
    await app.close();
    process.exit(0);
  });
}
