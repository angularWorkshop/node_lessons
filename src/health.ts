import type { FastifyInstance } from 'fastify';
import type { Db } from './db.ts';

export class TimeoutError extends Error {
  constructor(ms: number) {
    super(`Timed out after ${ms} ms`);
    this.name = 'TimeoutError';
  }
}

/** Promise с таймаутом (как withTimeout из topic-01): таймер снимается в любом исходе. */
export async function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new TimeoutError(ms)), ms);
  });
  try {
    return await Promise.race([promise, timeout]);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * /health — liveness: «процесс жив и отвечает». Ничего внешнего не трогает, иначе оркестратор
 * перезапустит здоровый процесс из-за упавшей базы.
 * /ready — readiness: «можно слать трафик». Проверяет зависимости, каждая — с таймаутом.
 */
export async function healthRoutes(app: FastifyInstance, { db, timeoutMs }: { db: Db; timeoutMs: number }): Promise<void> {
  app.get('/health', async (_request, reply) => {
    reply.header('cache-control', 'no-store');
    return { status: 'ok' };
  });

  app.get('/ready', async (request, reply) => {
    reply.header('cache-control', 'no-store');
    try {
      await withTimeout(db.$client.query('SELECT 1'), timeoutMs);
      return { status: 'ready', checks: { db: 'ok' } };
    } catch (err) {
      // Причину — в лог, наружу — только статус проверки.
      request.log.warn({ err }, 'readiness check failed: db');
      return reply.code(503).send({ status: 'not_ready', checks: { db: 'fail' } });
    }
  });
}
