import { randomUUID } from 'node:crypto';
import { HttpException, Inject, Injectable, type CallHandler, type ExecutionContext, type NestInterceptor } from '@nestjs/common';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { catchError, tap, throwError, type Observable } from 'rxjs';
import { REQUEST_LOG, type RequestLog } from './request-log.ts';

@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  constructor(@Inject(REQUEST_LOG) private readonly log: RequestLog) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const http = context.switchToHttp();
    const request = http.getRequest<FastifyRequest>();
    const reply = http.getResponse<FastifyReply>();
    const header = request.headers['x-request-id'];
    const requestId = (Array.isArray(header) ? header[0] : header) || randomUUID();
    const started = performance.now();

    // ДО обработчика: заголовок с id ставим сразу — он нужен и в ответе с ошибкой.
    reply.header('x-request-id', requestId);

    const write = (statusCode: number) => {
      const ms = performance.now() - started;
      this.log.push({ method: request.method, url: request.url, statusCode, requestId, ms });
      return ms;
    };

    // ПОСЛЕ обработчика: успех или ошибка.
    return next.handle().pipe(
      tap(() => {
        const ms = write(reply.statusCode);
        reply.header('x-response-time', ms.toFixed(1));
      }),
      catchError((error: unknown) => {
        write(error instanceof HttpException ? error.getStatus() : 500);
        return throwError(() => error);
      }),
    );
  }
}
