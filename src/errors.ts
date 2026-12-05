import type { FastifyError, FastifyInstance } from 'fastify';

/** Коды курса (S3, тема 13): короткие, по статусу. */
const CODES: Record<number, string> = {
  400: 'VALIDATION',
  401: 'UNAUTHORIZED',
  403: 'FORBIDDEN',
  404: 'NOT_FOUND',
  409: 'CONFLICT',
};

/** Элемент details ошибки валидации — формат всего курса (S2, S3). */
export interface Detail {
  field: string;
  message: string;
}

/** Ошибка, которую код бросает намеренно: статус + код + сообщение (+ details). Как HttpError из S2. */
export class AppError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly details: Detail[] = [],
    readonly code: string = CODES[status] ?? `HTTP_${status}`,
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export const badRequest = (message: string, details: Detail[]) => new AppError(400, message, details);
export const unauthorized = (message = 'Нужен действительный токен') => new AppError(401, message);
export const forbidden = (message = 'Недостаточно прав') => new AppError(403, message);
export const notFound = (message: string) => new AppError(404, message);
export const conflict = (message: string) => new AppError(409, message);

/**
 * Единый формат ошибок { error: { code, message, details } } для всего, что может случиться:
 * свои AppError, ошибки валидации Ajv, ошибки самого Fastify (битый JSON, 415, 413), 404 и 500.
 */
export function registerErrorHandling(app: FastifyInstance): void {
  app.setErrorHandler((err: FastifyError | AppError, request, reply) => {
    if (err instanceof AppError) {
      return reply.code(err.status).send({ error: { code: err.code, message: err.message, details: err.details } });
    }
    if ('validation' in err && err.validation) {
      const details = err.validation.map((v) => {
        const params = v.params as Record<string, unknown>;
        const path = v.instancePath.slice(1).replaceAll('/', '.') || String(params.missingProperty ?? params.additionalProperty ?? '');
        return { field: path || err.validationContext || 'request', message: v.message ?? 'invalid' };
      });
      return reply.code(400).send({ error: { code: 'VALIDATION', message: 'Некорректные данные запроса', details } });
    }
    const status = typeof err.statusCode === 'number' && err.statusCode >= 400 && err.statusCode < 500 ? err.statusCode : 500;
    if (status === 500) {
      request.log.error(err);
      return reply.code(500).send({ error: { code: 'INTERNAL', message: 'Внутренняя ошибка сервера', details: [] } });
    }
    // Ошибки Fastify до обработчика: битый JSON (400), не тот Content-Type (415), большое тело (413)…
    const code = CODES[status] ?? err.code ?? `HTTP_${status}`;
    return reply.code(status).send({ error: { code, message: err.message, details: status === 400 ? [{ field: 'body', message: err.message }] : [] } });
  });

  // Fastify отвечает 404 и на неизвестный путь, и на неизвестный метод — так и оставляем (контракт: 405 не нужен).
  app.setNotFoundHandler((request, reply) => {
    reply.code(404).send({ error: { code: 'NOT_FOUND', message: `Маршрут ${request.method} ${request.url} не найден`, details: [] } });
  });
}
