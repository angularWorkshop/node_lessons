/**
 * Ошибка приложения с HTTP-статусом — как AppError из S1 (topic-04).
 * В S3+ её превратит в ответ { error: { code, message, details } } обработчик ошибок Fastify.
 */
export class AppError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details: { constraint?: string; column?: string } = {},
    options?: { cause?: unknown },
  ) {
    super(message, options);
    this.name = 'AppError';
  }
}

/**
 * TODO: превратить ошибку ограничения Postgres (поле code — SQLSTATE) в AppError:
 *   23505 unique_violation   → 409 CONFLICT,   details.constraint
 *   23514 check_violation    → 400 VALIDATION, details.constraint
 *   23502 not_null_violation → 400 VALIDATION, details.column
 * Любую другую ошибку вернуть как есть. Исходную ошибку положи в cause, но не в message.
 */
export function mapDbError(err: unknown): unknown {
  return err;
}
