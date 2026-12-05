import Fastify, { type FastifyInstance } from 'fastify';

/** Настройки приложения — см. CONTRACT.md, раздел 1. Сигнатуру не меняйте: по ней работает зачётный сьют. */
export interface AppOptions {
  /** Папка PGlite; не задана — база в памяти. */
  dataDir?: string;
  /** Секрет подписи токенов. */
  jwtSecret?: string;
  /** Админ, который создаётся при старте, если его ещё нет. */
  admin?: { email: string; password: string };
  logger?: boolean;
}

/**
 * Фабрика приложения: база + миграции + маршруты, БЕЗ listen().
 * server.ts слушает порт, тесты зовут app.inject(). app.close() должен закрывать и базу.
 *
 * TODO — всё по CONTRACT.md:
 *  1. База: PGlite ({ dataDir, extensions: { btree_gist } }) + миграции из migrations/ + Drizzle
 *     (зависимости уже в package.json). Закрыть базу в хуке onClose.
 *  2. Единый формат ошибок: setErrorHandler + setNotFoundHandler → { error: { code, message, details } }.
 *     Ajv: removeAdditional: false (лишние поля → 400) и coerceTypes без 'array'.
 *  3. Пользователи: POST /auth/register, POST /auth/login (scrypt + JWT HS256), GET /auth/me;
 *     админ из options.admin. Проверка токена и ролей — в хуке onRequest (он раньше валидации тела).
 *  4. Комнаты: GET /rooms (keyset по id), GET /rooms/:id, POST и DELETE /rooms/:id — только admin.
 *  5. Брони: POST /bookings (EXCLUDE + транзакция, 23P01 → 409), GET /bookings (фильтры + keyset
 *     по (startsAt, id)), GET /bookings/:id, DELETE /bookings/:id — автор или admin.
 *  6. OpenAPI: @fastify/swagger и GET /openapi.json.
 */
export async function buildApp(options: AppOptions = {}): Promise<FastifyInstance> {
  const app = Fastify({ logger: options.logger ?? false });

  app.get('/health', async () => ({ status: 'ok' }));

  // TODO: всё остальное.

  await app.ready();
  return app;
}
