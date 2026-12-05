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
 * Временный обработчик ошибок (app.setErrorHandler). Подробно разберём и доделаем в теме 13,
 * пока он держит формат ответа из S2:
 * - HttpError → его статус и код;
 * - ошибка схемы (err.validation) → 400 VALIDATION со всеми проблемами в details;
 * - ошибки самого Fastify со статусом 4xx (415, 413, битый JSON…) → тот же статус, код Fastify;
 * - всё остальное → 500 без подробностей.
 *
 * TODO: сделать обработчик окончательным — клиент не должен видеть коды FST_ERR_*:
 *  - FST_ERR_CTP_INVALID_MEDIA_TYPE → 415 UNSUPPORTED_MEDIA_TYPE;
 *  - FST_ERR_CTP_BODY_TOO_LARGE     → 413 PAYLOAD_TOO_LARGE;
 *  - FST_ERR_CTP_INVALID_JSON_BODY и FST_ERR_CTP_EMPTY_JSON_BODY → 400 INVALID_JSON;
 *  - FST_ERR_BAD_URL                → 400 BAD_REQUEST;
 *  - прочие 4xx со statusCode       → тот же статус, код BAD_REQUEST.
 * Удобно завести таблицу { [код Fastify]: { status, code, message } }.
 */
export function errorHandler(err: FastifyError, request: FastifyRequest, reply: FastifyReply) {
  if (err instanceof HttpError) {
    return reply.code(err.status).send(errorBody(err.code, err.message, err.details));
  }
  if (err.validation) {
    const message = VALIDATION_MESSAGES[err.validationContext ?? 'body'] ?? 'Invalid request';
    return reply.code(400).send(errorBody('VALIDATION', message, validationDetails(err)));
  }
  if (err.statusCode !== undefined && err.statusCode >= 400 && err.statusCode < 500) {
    return reply.code(err.statusCode).send(errorBody(err.code ?? 'BAD_REQUEST', err.message));
  }
  // Неожиданная ошибка: подробности (стек, текст) — в лог с reqId запроса, клиенту — ничего лишнего.
  request.log.error({ err }, 'unhandled error');
  return reply.code(500).send(errorBody('INTERNAL', 'Internal Server Error'));
}
