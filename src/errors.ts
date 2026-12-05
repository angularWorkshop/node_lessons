import type { FastifyError, FastifyReply, FastifyRequest } from 'fastify';

/**
 * Ошибка, которую код бросает намеренно (как в S2): обработчик ошибок превратит её
 * в ответ { error: { code, message, details? } } с нужным статусом.
 */
export class HttpError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = 'HttpError';
  }
}

export interface ErrorBody {
  error: { code: string; message: string; details?: unknown };
}

export function errorBody(code: string, message: string, details?: unknown): ErrorBody {
  const error: ErrorBody['error'] = { code, message };
  if (details !== undefined) error.details = details;
  return { error };
}

export interface Issue {
  field: string;
  message: string;
}

const VALIDATION_MESSAGES: Record<string, string> = {
  body: 'Invalid request body',
  querystring: 'Invalid query parameters',
  params: 'Invalid path parameters',
  headers: 'Invalid headers',
};

/**
 * Ошибки Ajv → details в формате S2: [{ field, message }].
 * required и additionalProperties указывают поле в params, остальные — в instancePath ('/capacity').
 */
export function validationDetails(err: FastifyError): Issue[] {
  return (err.validation ?? []).map((v) => {
    if (v.keyword === 'required') return { field: String(v.params.missingProperty), message: 'is required' };
    if (v.keyword === 'additionalProperties') return { field: String(v.params.additionalProperty), message: 'unknown field' };
    const field = v.instancePath.replace(/^\//, '').replace(/\//g, '.') || `(${err.validationContext ?? 'body'})`;
    return { field, message: v.message ?? 'is invalid' };
  });
}

/**
 * Ошибки самого Fastify → наши стабильные коды (как были в S2).
 * Коды FST_ERR_* — деталь фреймворка: клиент не должен зависеть от того, на чём написан сервер.
 */
const FASTIFY_ERRORS: Record<string, { status: number; code: string; message: string }> = {
  FST_ERR_CTP_INVALID_MEDIA_TYPE: { status: 415, code: 'UNSUPPORTED_MEDIA_TYPE', message: 'Content-Type must be application/json' },
  FST_ERR_CTP_BODY_TOO_LARGE: { status: 413, code: 'PAYLOAD_TOO_LARGE', message: 'Request body is too large' },
  FST_ERR_CTP_INVALID_JSON_BODY: { status: 400, code: 'INVALID_JSON', message: 'Request body is not valid JSON' },
  FST_ERR_CTP_EMPTY_JSON_BODY: { status: 400, code: 'INVALID_JSON', message: 'Request body is empty' },
  FST_ERR_BAD_URL: { status: 400, code: 'BAD_REQUEST', message: 'Malformed URL' },
};

/**
 * Единый обработчик ошибок (app.setErrorHandler и frameworkErrors). Любая ошибка → { error: { code, message, details? } }:
 * - HttpError → его статус и код;
 * - ошибка схемы (err.validation) → 400 VALIDATION со всеми проблемами в details;
 * - известные ошибки Fastify → наши коды из FASTIFY_ERRORS;
 * - прочие 4xx со statusCode → тот же статус, код BAD_REQUEST;
 * - всё остальное (включая 5xx от библиотек) → лог error + 500 без подробностей.
 * Ожидаемые ошибки (4xx) в лог уровня error не пишем — это не сбой сервера.
 */
// TODO: первым делом — if (err instanceof AppError) → reply.code(err.status) и errorBody(err.code, err.message, err.details).
//       Проверяй базовый класс, а не список подклассов. cause наружу не отдавать.
//       Когда все ошибки станут доменными (idempotency.ts, query.ts, routes/users.ts), HttpError можно удалить.
export function errorHandler(err: FastifyError, request: FastifyRequest, reply: FastifyReply) {
  if (err instanceof HttpError) {
    return reply.code(err.status).send(errorBody(err.code, err.message, err.details));
  }
  if (err.validation) {
    const message = VALIDATION_MESSAGES[err.validationContext ?? 'body'] ?? 'Invalid request';
    return reply.code(400).send(errorBody('VALIDATION', message, validationDetails(err)));
  }
  const known = err.code ? FASTIFY_ERRORS[err.code] : undefined;
  if (known) {
    return reply.code(known.status).send(errorBody(known.code, known.message));
  }
  if (err.statusCode !== undefined && err.statusCode >= 400 && err.statusCode < 500) {
    return reply.code(err.statusCode).send(errorBody('BAD_REQUEST', err.message));
  }
  // Неожиданная ошибка: подробности (стек, текст) — в лог с reqId запроса, клиенту — ничего лишнего.
  request.log.error({ err }, 'unhandled error');
  return reply.code(500).send(errorBody('INTERNAL', 'Internal Server Error'));
}
