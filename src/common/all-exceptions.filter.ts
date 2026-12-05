import { Catch, HttpException, Logger, type ArgumentsHost, type ExceptionFilter } from '@nestjs/common';
import type { FastifyReply } from 'fastify';
import { ValidationFailedException, type Detail } from './validation.ts';

/** Коды курса (S3, тема 13): короткие, по статусу. */
const CODES: Record<number, string> = {
  400: 'VALIDATION',
  401: 'UNAUTHORIZED',
  403: 'FORBIDDEN',
  404: 'NOT_FOUND',
  409: 'CONFLICT',
  500: 'INTERNAL',
};

/**
 * Единый формат ошибок { error: { code, message, details } } (как в topic-42).
 * Ловит всё: HttpException из кода и пайпов, 404 неизвестного маршрута и ошибки самого Fastify
 * до обработчика (битый JSON — FastifyError со statusCode 400), неожиданное → 500.
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger('Exceptions');

  catch(exception: unknown, host: ArgumentsHost): void {
    const reply = host.switchToHttp().getResponse<FastifyReply>();
    const { status, message, details } = describe(exception);
    if (status === 500) this.logger.error(exception);
    reply.status(status).send({ error: { code: CODES[status] ?? `HTTP_${status}`, message, details } });
  }
}

function describe(exception: unknown): { status: number; message: string; details: Detail[] } {
  // ValidationPipe (exceptionFactory), ID_PIPE, курсор, endsAt <= startsAt — details уже { field, message }.
  if (exception instanceof ValidationFailedException) return { status: 400, message: exception.message, details: exception.details };
  if (exception instanceof HttpException) {
    const status = exception.getStatus();
    return { status, message: exception.message, details: status === 400 ? [{ field: 'request', message: exception.message }] : [] };
  }
  const statusCode = (exception as { statusCode?: unknown })?.statusCode;
  if (typeof statusCode === 'number' && statusCode >= 400 && statusCode < 500) {
    // Ошибки Fastify до обработчика: битый JSON (400), не тот Content-Type (415), большое тело (413).
    const message = (exception as Error).message;
    return { status: statusCode, message, details: statusCode === 400 ? [{ field: 'body', message }] : [] };
  }
  return { status: 500, message: 'Внутренняя ошибка сервера', details: [] };
}
