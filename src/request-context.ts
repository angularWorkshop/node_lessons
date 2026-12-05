import { Inject, Injectable, Scope } from '@nestjs/common';
import { REQUEST } from '@nestjs/core';
import type { FastifyRequest } from 'fastify';

let instances = 0;

/** Контекст одного запроса: новый экземпляр на каждый HTTP-запрос. */
@Injectable({ scope: Scope.REQUEST })
export class RequestContext {
  readonly instanceId = ++instances;
  readonly requestId: string;

  constructor(@Inject(REQUEST) request: FastifyRequest | undefined) {
    // Вне HTTP (например, app.resolve в тесте) запроса нет — request будет undefined.
    const header = request?.headers['x-request-id'];
    this.requestId = (Array.isArray(header) ? header[0] : header) || `req-${this.instanceId}`;
  }
}
