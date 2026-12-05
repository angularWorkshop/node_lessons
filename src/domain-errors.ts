/**
 * Доменные ошибки приложения (как в теме 04). Код (code) — для программ, message — для людей,
 * status — подсказка HTTP-слою. cause — исходная ошибка: она для логов, клиенту не уходит.
 * Сервисы бросают эти ошибки и ничего не знают про Fastify и reply.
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

export class ConflictError extends AppError {
  constructor(message: string, options: { cause?: unknown } = {}) {
    super(message, { code: 'CONFLICT', status: 409, cause: options.cause });
  }
}
