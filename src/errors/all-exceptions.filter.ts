import { Catch, HttpException, type ArgumentsHost, type ExceptionFilter } from '@nestjs/common';
import type { ValidationError } from 'class-validator';
import type { FastifyReply } from 'fastify';
import { DomainError } from './domain-error.ts';
import { ValidationFailedException } from './validation-failed.exception.ts';

/** Коды курса (как в S3, тема 13): короткие, по статусу. */
const CODES: Record<number, string> = {
  400: 'VALIDATION',
  401: 'UNAUTHORIZED',
  403: 'FORBIDDEN',
  404: 'NOT_FOUND',
  409: 'CONFLICT',
};

export interface Detail {
  field: string;
  message: string;
}

export interface ErrorBody {
  error: { code: string; message: string; details?: Detail[] };
}

/** Единый формат ошибок: { error: { code, message, details? } } — для любых исключений. */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost): void {
    const reply = host.switchToHttp().getResponse<FastifyReply>();
    const { status, body } = toErrorBody(exception);
    reply.status(status).send(body);
  }
}

/** Дерево ValidationError → плоский список { field, message }; вложенные поля — через точку (items.0.name). */
export function toDetails(errors: ValidationError[], prefix = ''): Detail[] {
  return errors.flatMap((e) => {
    const field = prefix + e.property;
    const own = Object.values(e.constraints ?? {}).map((message) => ({ field, message }));
    return [...own, ...toDetails(e.children ?? [], `${field}.`)];
  });
}

export function toErrorBody(exception: unknown): { status: number; body: ErrorBody } {
  if (exception instanceof DomainError) {
    return { status: exception.status, body: { error: { code: exception.code, message: exception.message } } };
  }
  if (exception instanceof ValidationFailedException) {
    const details = toDetails(exception.errors);
    return { status: 400, body: { error: { code: 'VALIDATION', message: exception.message, details } } };
  }
  if (exception instanceof HttpException) {
    const status = exception.getStatus();
    const code = CODES[status] ?? `HTTP_${status}`;
    return { status, body: { error: { code, message: exception.message } } };
  }
  // Неизвестная ошибка: подробности — в лог, клиенту — ничего лишнего.
  console.error(exception);
  return { status: 500, body: { error: { code: 'INTERNAL', message: 'Внутренняя ошибка сервера' } } };
}
