import type { FastifyError, FastifyInstance } from 'fastify';

export interface Issue {
  field: string;
  message: string;
}

/**
 * Ожидаемая ошибка с HTTP-статусом (404, 409, 400…): обработчик ошибок отдаст её клиенту
 * как есть в едином формате { error: { code, message, details? } }.
 */
export class AppError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details?: Issue[],
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export const notFound = (message: string) => new AppError(404, 'NOT_FOUND', message);
export const conflict = (message: string, code = 'CONFLICT') => new AppError(409, code, message);
export const badRequest = (message: string, details: Issue[]) => new AppError(400, 'VALIDATION', message, details);

/** Код ошибки Postgres (23505, 23P01…). Drizzle кладёт исходную ошибку в cause — смотрим и туда. */
export function pgCode(err: unknown): string | undefined {
  const e = err as { code?: unknown; cause?: { code?: unknown } } | null;
  const code = e?.cause?.code ?? e?.code;
  return typeof code === 'string' ? code : undefined;
}

/** Единый формат ошибок (S3): валидация → 400, AppError → свой статус, остальное → 500 без подробностей. */
export function registerErrorHandler(app: FastifyInstance): void {
  app.setErrorHandler((err: FastifyError | AppError, request, reply) => {
    if (err instanceof AppError) {
      const error: Record<string, unknown> = { code: err.code, message: err.message };
      if (err.details) error.details = err.details;
      return reply.code(err.status).send({ error });
    }
    if (err.validation) {
      const details = err.validation.map((v) => ({
        field:
          v.instancePath.slice(1).replace(/\//g, '.') ||
          String((v.params as { missingProperty?: string }).missingProperty ?? err.validationContext ?? ''),
        message: v.message ?? 'is invalid',
      }));
      return reply.code(400).send({ error: { code: 'VALIDATION', message: `Invalid ${err.validationContext ?? 'request'}`, details } });
    }
    if (err.statusCode && err.statusCode < 500) {
      return reply.code(err.statusCode).send({ error: { code: err.code ?? 'BAD_REQUEST', message: err.message } });
    }
    request.log.error(err);
    return reply.code(500).send({ error: { code: 'INTERNAL', message: 'Internal Server Error' } });
  });

  app.setNotFoundHandler((request, reply) =>
    reply.code(404).send({ error: { code: 'NOT_FOUND', message: `Route ${request.method} ${request.url} not found` } }),
  );
}
