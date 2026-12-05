import type { FastifyInstance, FastifyRequest } from 'fastify';
import type { Role } from '../db/schema.ts';
import { forbidden, unauthorized } from '../errors.ts';
import { verifyToken } from './jwt.ts';

export interface AuthUser {
  id: number;
  role: Role;
}

/** Что маршрут говорит о доступе: config: { public: true } или config: { roles: ['admin'] }. */
export interface AccessConfig {
  public?: boolean;
  roles?: Role[];
}

declare module 'fastify' {
  interface FastifyRequest {
    user: AuthUser | null;
  }
  interface FastifyContextConfig extends AccessConfig {}
}

/**
 * Аутентификация и роли — в onRequest, а не в preHandler: onRequest идёт ДО разбора тела
 * и валидации, поэтому без токена ответ 401, а у user с невалидным телом — 403, а не 400.
 * Порядок из контракта: 401 → 403 → 400.
 */
export function registerAuth(app: FastifyInstance, secret: string): void {
  app.decorateRequest('user', null);

  app.addHook('onRequest', async (request: FastifyRequest) => {
    // Неизвестный маршрут: пусть ответит setNotFoundHandler (404), а не 401.
    if (request.routeOptions.url === undefined) return;
    const config = request.routeOptions.config;
    if (config.public) return;

    const [type, token] = request.headers.authorization?.split(' ') ?? [];
    const payload = type === 'Bearer' && token ? verifyToken(token, secret) : null;
    if (!payload) throw unauthorized();
    request.user = { id: payload.sub, role: payload.role };

    if (config.roles && !config.roles.includes(payload.role)) throw forbidden(`Нужна роль: ${config.roles.join(', ')}`);
  });
}

/** Пользователь запроса на защищённом маршруте (хук уже проверил, что он есть). */
export function currentUser(request: FastifyRequest): AuthUser {
  if (!request.user) throw unauthorized();
  return request.user;
}
