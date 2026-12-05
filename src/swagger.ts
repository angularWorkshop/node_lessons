import type { FastifyInstance } from 'fastify';

/**
 * OpenAPI из схем маршрутов. Пакеты @fastify/swagger и @fastify/swagger-ui уже в зависимостях.
 *
 * TODO: app.register(swagger, { openapi: { openapi: '3.0.3', info: { title: 'Rooms API', version: '1.0.0' }, tags },
 *       refResolver: { buildLocalReference } }) и app.register(swaggerUi, { routePrefix: '/docs' }).
 */
export function registerSwagger(app: FastifyInstance): void {
  void app;
}
