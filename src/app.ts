import Fastify, { type FastifyInstance, type FastifyServerOptions } from 'fastify';
import { bookingsRoutes } from './bookings.ts';
import { systemClock, type Clock } from './clock.ts';
import type { Db } from './db.ts';
import { registerErrorHandler } from './errors.ts';
import { JobQueue, type RetryPolicy } from './jobs.ts';
import { REMINDER_JOB, type Notify, type Reminder } from './reminders.ts';
import { roomsRoutes } from './rooms.ts';

export interface AppOptions {
  logger?: FastifyServerOptions['logger'];
  clock?: Clock;
  /** Куда отправлять напоминания (почта, мессенджер). По умолчанию — строка в лог. */
  notify?: Notify;
  /** Политика повторов фоновых задач (по умолчанию DEFAULT_RETRY). */
  retry?: Partial<RetryPolicy>;
}

/**
 * Фабрика приложения: собирает Fastify-инстанс, но НЕ слушает порт.
 * server.ts вызывает listen() для превью, тесты — inject() без сети.
 */
export function buildApp(db: Db, options: AppOptions = {}): FastifyInstance {
  const app = Fastify({
    logger: options.logger ?? false,
    // Лишние поля — ошибка 400, а не тихое удаление.
    ajv: { customOptions: { removeAdditional: false } },
  });
  registerErrorHandler(app);

  const jobs = new JobQueue(options.clock ?? systemClock, app.log, { retry: options.retry });
  const notify: Notify = options.notify ?? ((reminder) => app.log.info({ reminder }, 'reminder sent'));
  jobs.register(REMINDER_JOB, (payload) => notify(payload as Reminder));
  app.addHook('onClose', async () => jobs.stop());

  app.get('/health', async () => ({ status: 'ok' }));
  app.register(roomsRoutes, { db });
  app.register(bookingsRoutes, { db, jobs });

  return app;
}
