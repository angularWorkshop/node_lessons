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
  // TODO: для каждой ошибки из err.validation:
  //  - keyword 'required'             → { field: v.params.missingProperty, message: 'is required' }
  //  - keyword 'additionalProperties' → { field: v.params.additionalProperty, message: 'unknown field' }
  //  - иначе field из instancePath: '/capacity' → 'capacity', '/equipment/1' → 'equipment.1',
  //    пустой путь → `(${err.validationContext})`, например '(body)'; message — v.message.
  void err;
  return [];
}

/**
 * Временный обработчик ошибок (app.setErrorHandler). Подробно разберём и доделаем в теме 13,
 * пока он держит формат ответа из S2:
 * - HttpError → его статус и код;
 * - ошибка схемы (err.validation) → 400 VALIDATION со всеми проблемами в details;
 * - ошибки самого Fastify со статусом 4xx (415, 413, битый JSON…) → тот же статус, код Fastify;
 * - всё остальное → 500 без подробностей.
 */
export function errorHandler(err: FastifyError, request: FastifyRequest, reply: FastifyReply) {
  if (err instanceof HttpError) {
    return reply.code(err.status).send(errorBody(err.code, err.message, err.details));
  }
  // TODO: if (err.validation) → 400, код 'VALIDATION', message из VALIDATION_MESSAGES[err.validationContext],
  //       details — validationDetails(err). Пока ошибка схемы уходит ниже как «4xx от Fastify».
  void VALIDATION_MESSAGES;
  if (err.statusCode !== undefined && err.statusCode >= 400 && err.statusCode < 500) {
    return reply.code(err.statusCode).send(errorBody(err.code ?? 'BAD_REQUEST', err.message));
  }
  // Неожиданная ошибка: подробности (стек, текст) — в лог с reqId запроса, клиенту — ничего лишнего.
  request.log.error({ err }, 'unhandled error');
  return reply.code(500).send(errorBody('INTERNAL', 'Internal Server Error'));
}
