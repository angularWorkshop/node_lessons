import type { FastifyError, FastifyInstance } from 'fastify';

/** Одна проблема в запросе: какое поле и что с ним не так (как в S2–S5). */
export interface Issue {
  field: string;
  message: string;
}

/** Ошибка, которую мы бросаем сами: знает HTTP-статус и машинный код. */
export class AppError extends Error {
  constructor(
    readonly statusCode: number,
    readonly code: string,
    message: string,
    readonly details?: Issue[],
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export interface ErrorBody {
  error: { code: string; message: string; details?: Issue[] };
}

/** Коды для ошибок, которые бросает сам Fastify и его плагины (у них есть statusCode). */
const CODES: Record<number, string> = {
  400: 'VALIDATION',
  401: 'UNAUTHORIZED',
  403: 'FORBIDDEN',
  404: 'NOT_FOUND',
  409: 'CONFLICT',
  413: 'PAYLOAD_TOO_LARGE',
  415: 'UNSUPPORTED_MEDIA_TYPE',
  429: 'RATE_LIMITED',
};

/**
 * Код ошибки Postgres ('23505' — нарушение UNIQUE, '23503' — внешнего ключа…).
 * Drizzle заворачивает ошибку драйвера, поэтому ищем code и в err, и в err.cause.
 */
export function pgErrorCode(err: unknown): string | undefined {
  for (let e: unknown = err; e && typeof e === 'object'; e = (e as { cause?: unknown }).cause) {
    const code = (e as { code?: unknown }).code;
    if (typeof code === 'string' && /^[0-9A-Z]{5}$/.test(code)) return code;
  }
  return undefined;
}

/**
 * Ошибки Ajv → details в формате курса: [{ field, message }] (как validationDetails в S3).
 * required и additionalProperties указывают поле в params, остальные — в instancePath ('/email').
 */
export function validationDetails(err: Pick<FastifyError, 'validation' | 'validationContext'>): Issue[] {
  return (err.validation ?? []).map((v) => {
    if (v.keyword === 'required') return { field: String(v.params.missingProperty), message: 'is required' };
    if (v.keyword === 'additionalProperties') return { field: String(v.params.additionalProperty), message: 'unknown field' };
    const field = v.instancePath.replace(/^\//, '').replace(/\//g, '.') || `(${err.validationContext ?? 'body'})`;
    return { field, message: v.message ?? 'is invalid' };
  });
}

/** Единый формат ошибок: { error: { code, message, details? } } — как в S3 и в S8. */
export function registerErrorHandlers(app: FastifyInstance): void {
  app.setErrorHandler((err, request, reply) => {
    if (err instanceof AppError) {
      const { statusCode, code, message, details } = err;
      return reply.code(statusCode).send({ error: { code, message, ...(details ? { details } : {}) } });
    }
    const e = err as FastifyError;
    if (e.validation) {
      return reply.code(400).send({ error: { code: 'VALIDATION', message: 'Некорректные данные', details: validationDetails(e) } });
    }
    if (e.statusCode && e.statusCode >= 400 && e.statusCode < 500) {
      return reply.code(e.statusCode).send({ error: { code: CODES[e.statusCode] ?? `HTTP_${e.statusCode}`, message: e.message } });
    }
    // Неизвестная ошибка: подробности — в лог, клиенту — ничего лишнего.
    request.log.error(err);
    return reply.code(500).send({ error: { code: 'INTERNAL', message: 'Внутренняя ошибка сервера' } });
  });

  app.setNotFoundHandler((request, reply) => {
    reply.code(404).send({ error: { code: 'NOT_FOUND', message: `Маршрут ${request.method} ${request.url} не найден` } });
  });
}
