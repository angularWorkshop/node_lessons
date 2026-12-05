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
 * Дренаж: дождаться запросов в работе до того, как onClose закроет базу.
 * TODO: счётчик запросов в работе (onRequest / onResponse) и хук preClose, который ждёт, пока он станет 0.
 */
export function drainOnClose(app: FastifyInstance): void {
  void app;
}

export interface ShutdownOptions {
  app: FastifyInstance;
  /** Сколько ждать app.close(), мс; дальше — принудительный выход. */
  timeoutMs?: number;
  exit?: (code: number) => void;
  timers?: Timers;
}

/**
 * Обработчик сигнала (как в topic-04, но поверх Fastify).
 * TODO: первый сигнал — app.close() с таймаутом timeoutMs → exit(0) при успехе, exit(1) при ошибке или таймауте;
 *       второй сигнал во время остановки — exit(1) сразу; exit — не больше одного раза; таймер снимать.
 */
export function createShutdown({ app, timeoutMs = 10_000, exit = (code) => process.exit(code), timers = realTimers }: ShutdownOptions) {
  void timeoutMs;
  void exit;
  void timers;
  return async function shutdown(signal: string): Promise<void> {
    app.log.info({ signal }, 'shutdown started');
    throw new Error('Not implemented');
  };
}
