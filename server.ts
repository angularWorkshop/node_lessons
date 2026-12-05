import { ConfigService } from '@nestjs/config';
import { createApp } from './src/app.factory.ts';
import { AppModule } from './src/app.module.ts';
import type { Env } from './src/config/env.validation.ts';

// Живой сервер для превью. Переменные — из .env (см. .env.example) или окружения.
const app = await createApp(AppModule, { logger: true });
app.enableShutdownHooks();
const port = app.get(ConfigService<Env, true>).get('PORT', { infer: true });
await app.listen({ port, host: '0.0.0.0' });
console.log(`Nest слушает http://localhost:${port}`);
