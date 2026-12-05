import { createApp } from './src/app.factory.ts';
import { AppModule } from './src/app.module.ts';

// Живой сервер для превью StackBlitz и ручных curl. Тесты его не используют.
const app = await createApp(AppModule, { logger: true });
app.enableShutdownHooks();
const port = Number(process.env.PORT ?? 3000);
await app.listen({ port, host: '0.0.0.0' });
console.log(`Nest слушает http://localhost:${port}  — документация: /docs`);
