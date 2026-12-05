import type { FastifyError, FastifyInstance } from 'fastify';
import Type from 'typebox';

/** Ошибка с HTTP-статусом и машинным кодом: { error: { code, message, details } }. */
export class AppError extends Error {
  constructor(
    readonly statusCode: number,
    readonly code: string,
    message: string,
    readonly details: unknown[] = [],
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export const notFound = (what: string, id: number) => new AppError(404, 'NOT_FOUND', `${what} ${id} not found`);

/** Общая схема ошибки: регистрируется один раз через addSchema, в маршрутах — ссылка ErrorRef. */
export const ErrorSchema = Type.Object(
  {
    error: Type.Object({
      code: Type.String(),
      message: Type.String(),
      details: Type.Array(Type.Unknown()),
    }),
  },
  { $id: 'Error', description: 'Ошибка в едином формате' },
);
export const ErrorRef = { $ref: 'Error#' };

/** Единый формат ошибок: валидация → 400, AppError → свой статус, остальное → 500 без подробностей. */
export function registerErrorHandler(app: FastifyInstance): void {
  app.addSchema(ErrorSchema);

  app.setErrorHandler((err: FastifyError, request, reply) => {
    if (err.validation) {
      const details = err.validation.map((v) => ({ field: v.instancePath.slice(1).replace(/\//g, '.') || String(v.params.missingProperty ?? v.params.additionalProperty ?? '(body)'), message: v.message ?? 'invalid' }));
      return reply.code(400).send({ error: { code: 'VALIDATION', message: 'Request is invalid', details } });
    }
    if (err instanceof AppError) {
      return reply.code(err.statusCode).send({ error: { code: err.code, message: err.message, details: err.details } });
    }
    if (err.statusCode && err.statusCode < 500) {
      return reply.code(err.statusCode).send({ error: { code: err.code ?? 'BAD_REQUEST', message: err.message, details: [] } });
    }
    request.log.error({ err }, 'unhandled error');
    return reply.code(500).send({ error: { code: 'INTERNAL', message: 'Internal Server Error', details: [] } });
  });

  app.setNotFoundHandler((request, reply) => {
    reply.code(404).send({ error: { code: 'NOT_FOUND', message: `Route ${request.method} ${request.url} not found`, details: [] } });
  });
}
