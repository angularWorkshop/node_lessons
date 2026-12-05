import { Catch, type ArgumentsHost, type ExceptionFilter } from '@nestjs/common';

/**
 * TODO: единый формат ошибок { error: { code, message, details? } }.
 *
 * reply = host.switchToHttp().getResponse<FastifyReply>(); ответ — reply.status(status).send(body)
 *
 *  - DomainError                → его status, code и message
 *  - ValidationFailedException  → 400 VALIDATION, message исключения ('Некорректные данные'),
 *                                 details — плоский список { field, message } из exception.errors
 *                                 (ValidationError: property, constraints — объект «правило → текст»,
 *                                 children — вложенные поля; их field пишется через точку: items.0.name).
 *                                 Это исключение бросает ValidationPipe — см. exceptionFactory в app.factory.ts.
 *  - HttpException              → status = exception.getStatus(); code по статусу:
 *                                 400 VALIDATION, 401 UNAUTHORIZED, 403 FORBIDDEN, 404 NOT_FOUND,
 *                                 409 CONFLICT, остальные — `HTTP_${status}`; message = exception.message
 *                                 (ValidationFailedException — тоже HttpException, проверь его раньше).
 *  - всё остальное              → 500 INTERNAL, message 'Внутренняя ошибка сервера'
 *                                 (сам текст ошибки клиенту не показываем — только в console.error)
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  catch(exception: unknown, _host: ArgumentsHost): void {
    throw exception; // TODO
  }
}
