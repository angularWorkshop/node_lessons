import { buildApp } from './src/app.ts';

// Живой сервер для превью и ручных curl. Тесты его не используют.
const app = await buildApp({
  dataDir: process.env.DATA_DIR ?? './data',
  jwtSecret: process.env.JWT_SECRET,
  admin: { email: process.env.ADMIN_EMAIL ?? 'admin@example.com', password: process.env.ADMIN_PASSWORD ?? 'admin-pass-123' },
  logger: true,
});
app.enableShutdownHooks();
const port = Number(process.env.PORT ?? 3000);
await app.listen({ port, host: '0.0.0.0' });
console.log(`Nest слушает http://localhost:${port}  (OpenAPI: /openapi.json)`);
