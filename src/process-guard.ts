import type { EventEmitter } from 'node:events';

export interface ProcessLike extends EventEmitter {
  exit(code?: number): void;
}

export interface Logger {
  info(message: string): void;
  error(message: string, error?: unknown): void;
}

export interface GuardOptions {
  /** Освобождение ресурсов: закрыть сервер, БД, дописать логи. */
  shutdown: () => Promise<void>;
  /** Сколько ждать shutdown, прежде чем выйти принудительно. */
  timeoutMs?: number;
  proc?: ProcessLike;
  logger?: Logger;
}

const SIGNALS = ['SIGINT', 'SIGTERM'] as const;

/**
 * Ставит обработчики «последнего шанса» и сигналов остановки.
 *
 * - unhandledRejection / uncaughtException: логируем, корректно останавливаемся, код выхода 1.
 *   Продолжать работу после такой ошибки нельзя — состояние процесса неизвестно.
 * - SIGINT / SIGTERM: корректная остановка, код выхода 0.
 * - Повторный сигнал или ошибка во время остановки: немедленный выход с кодом 1.
 * - shutdown() упал или не уложился в timeoutMs: выход с кодом 1.
 * proc.exit вызывается ровно один раз. Возвращает функцию, снимающую обработчики.
 */
export function installProcessHandlers(options: GuardOptions): () => void {
  const { shutdown, timeoutMs = 5000, proc = process as ProcessLike, logger = console } = options;
  let shuttingDown = false;
  let exited = false;

  const exit = (code: number) => {
    if (exited) return;
    exited = true;
    proc.exit(code);
  };

  const begin = async (exitCode: number) => {
    if (shuttingDown) {
      logger.error('Forced exit: second signal or error during shutdown');
      exit(1);
      return;
    }
    shuttingDown = true;

    let timer: NodeJS.Timeout | undefined;
    const timeout = new Promise<'timeout'>((resolve) => {
      timer = setTimeout(() => resolve('timeout'), timeoutMs);
    });

    try {
      const outcome = await Promise.race([shutdown().then(() => 'done' as const), timeout]);
      if (outcome === 'timeout') {
        logger.error(`Shutdown timed out after ${timeoutMs} ms`);
        exit(1);
      } else {
        exit(exitCode);
      }
    } catch (err) {
      logger.error('Shutdown failed', err);
      exit(1);
    } finally {
      clearTimeout(timer);
    }
  };

  const onRejection = (reason: unknown) => {
    logger.error('Unhandled rejection', reason);
    void begin(1);
  };
  const onException = (err: Error) => {
    logger.error('Uncaught exception', err);
    void begin(1);
  };
  const onSignal = (signal: NodeJS.Signals) => {
    logger.info(`Received ${signal}, shutting down`);
    void begin(0);
  };

  proc.on('unhandledRejection', onRejection);
  proc.on('uncaughtException', onException);
  for (const s of SIGNALS) proc.on(s, onSignal);

  return () => {
    proc.off('unhandledRejection', onRejection);
    proc.off('uncaughtException', onException);
    for (const s of SIGNALS) proc.off(s, onSignal);
  };
}
