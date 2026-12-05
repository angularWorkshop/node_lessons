/**
 * Доменные ошибки приложения. Код (code) — для программ, message — для людей,
 * status — подсказка HTTP-слою. cause — исходная ошибка (стандартное поле Error, ES2022).
 */
export class AppError extends Error {
  readonly code: string;
  readonly status: number;
  readonly details?: unknown;

  constructor(message: string, options: { code: string; status: number; details?: unknown; cause?: unknown }) {
    super(message, { cause: options.cause });
    this.name = new.target.name;
    this.code = options.code;
    this.status = options.status;
    this.details = options.details;
  }
}

export class NotFoundError extends AppError {
  constructor(resource: string, id: string | number, options: { cause?: unknown } = {}) {
    super(`${resource} ${id} not found`, { code: 'NOT_FOUND', status: 404, cause: options.cause });
  }
}

export class ValidationError extends AppError {
  constructor(message: string, details?: unknown) {
    super(message, { code: 'VALIDATION', status: 400, details });
  }
}

export interface ErrorResponse {
  status: number;
  body: { error: { code: string; message: string; details?: unknown } };
}

/**
 * Превращает ЛЮБОЕ брошенное значение в ответ клиенту.
 * Известные ошибки (AppError) отдаются как есть; всё остальное — 500 без подробностей:
 * текст внутренней ошибки (SQL, пути, стек) клиенту видеть нельзя.
 */
export function toErrorResponse(err: unknown): ErrorResponse {
  if (err instanceof AppError) {
    const error: ErrorResponse['body']['error'] = { code: err.code, message: err.message };
    if (err.details !== undefined) error.details = err.details;
    return { status: err.status, body: { error } };
  }
  return { status: 500, body: { error: { code: 'INTERNAL', message: 'Internal Server Error' } } };
}
