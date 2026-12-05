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

/**
 * Временный обработчик ошибок (app.setErrorHandler). Подробно разберём и доделаем в теме 13,
 * пока он держит формат ответа из S2:
 * - HttpError → его статус и код;
 * - ошибки самого Fastify со статусом 4xx (415, 413, битый JSON…) → тот же статус, код Fastify;
 * - всё остальное → 500 без подробностей.
 */
export function errorHandler(err: FastifyError, _request: FastifyRequest, reply: FastifyReply) {
  if (err instanceof HttpError) {
    return reply.code(err.status).send(errorBody(err.code, err.message, err.details));
  }
  if (err.statusCode !== undefined && err.statusCode >= 400 && err.statusCode < 500) {
    return reply.code(err.statusCode).send(errorBody(err.code ?? 'BAD_REQUEST', err.message));
  }
  // TODO 4: вместо console.error — request.log.error({ err }, 'unhandled error'):
  //         строка уйдёт в pino вместе с reqId запроса и стеком ошибки.
  console.error(err);
  return reply.code(500).send(errorBody('INTERNAL', 'Internal Server Error'));
}
