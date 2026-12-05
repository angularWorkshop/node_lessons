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

/**
 * Ставит обработчики «последнего шанса» и сигналов остановки.
 *
 * TODO: сейчас процесс при ошибке выходит мгновенно, не закрыв ресурсы, а на сигналы не реагирует.
 * Требования (подробно — в README.md):
 * - unhandledRejection / uncaughtException → logger.error(...), await shutdown(), proc.exit(1);
 * - SIGINT / SIGTERM → logger.info(...), await shutdown(), proc.exit(0);
 * - повторный сигнал или ошибка во время остановки → немедленно proc.exit(1);
 * - shutdown() отклонился или не уложился в timeoutMs (по умолчанию 5000) → proc.exit(1);
 * - shutdown вызывается не больше одного раза, proc.exit — ровно один раз;
 * - вернуть функцию, которая снимает все поставленные обработчики (proc.off).
 */
export function installProcessHandlers(options: GuardOptions): () => void {
  const { proc = process as ProcessLike, logger = console } = options;

  proc.on('unhandledRejection', (reason) => {
    logger.error('Unhandled rejection', reason);
    proc.exit(1);
  });

  return () => {};
}
