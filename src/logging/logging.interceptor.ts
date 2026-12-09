import { Injectable, type CallHandler, type ExecutionContext, type NestInterceptor } from '@nestjs/common';
import type { Observable } from 'rxjs';

/**
 * TODO: interceptor логирования (как хуки onRequest/onResponse из S3).
 *
 * Внедри журнал: constructor(@Inject(REQUEST_LOG) private readonly log: RequestLog) {}
 *
 * ДО обработчика:
 *   - request/reply: context.switchToHttp().getRequest<FastifyRequest>() / getResponse<FastifyReply>()
 *   - requestId = заголовок x-request-id или randomUUID() (из 'node:crypto')
 *   - reply.header('x-request-id', requestId); запомни время старта (performance.now())
 * ПОСЛЕ — next.handle().pipe(...) из rxjs:
 *   - tap(() => …): запись { method, url, statusCode: reply.statusCode, requestId, ms } в this.log
 *                   и заголовок x-response-time = ms.toFixed(1)
 *   - catchError(error => …): запись со statusCode = error.getStatus() для HttpException, иначе 500,
 *                   затем return throwError(() => error) — ошибку не глотаем
 */
@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  intercept(_context: ExecutionContext, next: CallHandler): Observable<unknown> {
    return next.handle();
  }
}
