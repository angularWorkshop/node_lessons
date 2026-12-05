import type { FastifyInstance } from 'fastify';

/** Таймеры как зависимость: в проде — настоящие, в тестах — управляемые. */
export interface Timers {
  setTimeout(fn: () => void, ms: number): unknown;
  clearTimeout(handle: unknown): void;
}

export const realTimers: Timers = {
  setTimeout: (fn, ms) => setTimeout(fn, ms),
  clearTimeout: (handle) => clearTimeout(handle as NodeJS.Timeout),
};

/**
 * Дренаж: считаем запросы в работе, а preClose ждёт, пока их станет 0.
 * В этот момент Fastify уже отвечает 503 на новые запросы, так что счётчик только убывает.
 * Без дренажа onClose закроет базу под запросом, который ещё выполняется.
 */
export function drainOnClose(app: FastifyInstance): void {
  let inflight = 0;
  let onIdle: (() => void) | undefined;

  app.addHook('onRequest', async () => {
    inflight++;
  });
  app.addHook('onResponse', async () => {
    inflight--;
    if (inflight === 0) onIdle?.();
  });
  app.addHook('preClose', async () => {
    if (inflight > 0) await new Promise<void>((resolve) => (onIdle = resolve));
  });
}

export interface ShutdownOptions {
  app: FastifyInstance;
  /** Сколько ждать app.close(), мс; дальше — принудительный выход. */
  timeoutMs?: number;
  exit?: (code: number) => void;
  timers?: Timers;
}

/**
 * Обработчик сигнала (как в topic-04, но поверх Fastify):
 * первый сигнал — app.close() с таймаутом → exit(0) или exit(1);
 * второй сигнал во время остановки — exit(1) сразу. exit вызывается не больше одного раза.
 */
export function createShutdown({ app, timeoutMs = 10_000, exit = (code) => process.exit(code), timers = realTimers }: ShutdownOptions) {
  let started = false;
  let exited = false;
  const finish = (code: number) => {
    if (exited) return;
    exited = true;
    exit(code);
  };

  return async function shutdown(signal: string): Promise<void> {
    if (started) {
      app.log.warn({ signal }, 'second signal during shutdown, forcing exit');
      finish(1);
      return;
    }
    started = true;
    app.log.info({ signal }, 'shutdown started');

    const timer = timers.setTimeout(() => {
      app.log.error({ timeoutMs }, 'shutdown timed out, forcing exit');
      finish(1);
    }, timeoutMs);

    try {
      await app.close();
      timers.clearTimeout(timer);
      app.log.info('shutdown complete');
      finish(0);
    } catch (err) {
      timers.clearTimeout(timer);
      app.log.error({ err }, 'shutdown failed');
      finish(1);
    }
  };
}
