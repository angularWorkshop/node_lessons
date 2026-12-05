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

/** Ошибка Postgres: SQLSTATE в code, имя ограничения и колонки — в constraint/column. */
interface PgErrorLike {
  code?: unknown;
  constraint?: unknown;
  column?: unknown;
}

const str = (v: unknown): string | undefined => (typeof v === 'string' ? v : undefined);

/**
 * Превращает ошибку ограничения Postgres в AppError, остальное возвращает как есть.
 * В сообщение не попадают ни SQL, ни detail («Key (name)=(Альфа) already exists»):
 * клиенту — код и имя ограничения, полная ошибка остаётся в cause для логов.
 */
export function mapDbError(err: unknown): unknown {
  if (typeof err !== 'object' || err === null) return err;
  const { code, constraint, column } = err as PgErrorLike;
  switch (code) {
    case '23505': // unique_violation
      return new AppError(409, 'CONFLICT', 'Already exists', { constraint: str(constraint) }, { cause: err });
    case '23514': // check_violation
      return new AppError(400, 'VALIDATION', 'Value violates a check constraint', { constraint: str(constraint) }, { cause: err });
    case '23502': // not_null_violation
      return new AppError(400, 'VALIDATION', 'Required value is missing', { column: str(column) }, { cause: err });
    case '23P01': // exclusion_violation — пересечение броней
      return new AppError(409, 'BOOKING_OVERLAP', 'Room is already booked for this time', { constraint: str(constraint) }, { cause: err });
    default:
      return err;
  }
}
