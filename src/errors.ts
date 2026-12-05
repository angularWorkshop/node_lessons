/**
 * Доменные ошибки приложения. Код (code) — для программ, message — для людей,
 * status — подсказка HTTP-слою. cause — исходная ошибка (стандартное поле Error, ES2022).
 *
 * TODO:
 * - name у каждой ошибки должен совпадать с именем класса (NotFoundError, ValidationError…);
 * - cause должен сохраняться (подсказка: второй аргумент super(message, { cause }));
 * - NotFoundError: code 'NOT_FOUND', status 404, message `${resource} ${id} not found`;
 * - ValidationError: code 'VALIDATION', status 400, details сохраняются.
 */
export class AppError extends Error {
  readonly code: string;
  readonly status: number;
  readonly details?: unknown;

  constructor(message: string, options: { code: string; status: number; details?: unknown; cause?: unknown }) {
    super(message);
    this.code = options.code;
    this.status = options.status;
  }
}

export class NotFoundError extends AppError {
  constructor(resource: string, id: string | number, options: { cause?: unknown } = {}) {
    void options;
    super(`${resource} ${id} not found`, { code: 'NOT_FOUND', status: 404 });
  }
}

export class ValidationError extends AppError {
  constructor(message: string, details?: unknown) {
    void details;
    super(message, { code: 'VALIDATION', status: 400 });
  }
}

export interface ErrorResponse {
  status: number;
  body: { error: { code: string; message: string; details?: unknown } };
}

/**
 * Превращает ЛЮБОЕ брошенное значение в ответ клиенту.
 *
 * TODO: сейчас клиенту уходит текст любой внутренней ошибки (а там бывают SQL, пути, секреты),
 * а брошенная строка или undefined роняют саму функцию.
 * - AppError → { status: err.status, body: { error: { code, message, details? } } }
 *   (details только если они есть);
 * - всё остальное → 500, code 'INTERNAL', message 'Internal Server Error'.
 */
export function toErrorResponse(err: unknown): ErrorResponse {
  const e = err as AppError;
  return { status: e.status ?? 500, body: { error: { code: e.code ?? 'INTERNAL', message: e.message } } };
}
