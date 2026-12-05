import { Injectable } from '@nestjs/common';

let instances = 0;

// TODO: сделай провайдер REQUEST-скоупа: @Injectable({ scope: Scope.REQUEST }).
// TODO: получи текущий запрос в конструкторе: @Inject(REQUEST) request: FastifyRequest
//       (REQUEST — из '@nestjs/core', тип FastifyRequest — import type из 'fastify').
// requestId = заголовок x-request-id, а если его нет — `req-${instanceId}`.
// Вне HTTP (app.resolve в тесте) запроса нет: request будет undefined — учти это.
@Injectable()
export class RequestContext {
  readonly instanceId = ++instances;
  readonly requestId: string = 'TODO';
}
