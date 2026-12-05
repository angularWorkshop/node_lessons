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
 * /health — liveness: «процесс жив и отвечает».
 * /ready — readiness: «можно слать трафик».
 *
 * TODO: /health — заголовок Cache-Control: no-store; БД не трогать.
 * TODO: /ready — SELECT 1 через withTimeout(..., timeoutMs): 200 { status: 'ready', checks: { db: 'ok' } }
 *       или 503 { status: 'not_ready', checks: { db: 'fail' } }; причину — в request.log, не в ответ.
 */
export async function healthRoutes(app: FastifyInstance, { db, timeoutMs }: { db: Db; timeoutMs: number }): Promise<void> {
  void db;
  void timeoutMs;

  app.get('/health', async () => ({ status: 'ok' }));
}
