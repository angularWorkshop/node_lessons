import swagger from '@fastify/swagger';
import swaggerUi from '@fastify/swagger-ui';
import type { FastifyInstance } from 'fastify';

/**
 * OpenAPI из схем маршрутов: @fastify/swagger собирает спецификацию через хук onRoute,
 * поэтому регистрируется ДО маршрутов. UI — на /docs, JSON — на /docs/json.
 */
export function registerSwagger(app: FastifyInstance): void {
  app.register(swagger, {
    openapi: {
      openapi: '3.0.3',
      info: {
        title: 'Rooms API',
        version: '1.0.0',
        description: 'API бронирования переговорок',
      },
      tags: [
        { name: 'rooms', description: 'Переговорные' },
        { name: 'bookings', description: 'Брони' },
      ],
    },
    // Общие схемы (addSchema с $id) попадают в components.schemas под своим $id, а не как def-0.
    refResolver: {
      buildLocalReference: (json, _baseUri, _fragment, i) => (typeof json.$id === 'string' ? json.$id : `def-${i}`),
    },
  });
  app.register(swaggerUi, { routePrefix: '/docs' });
}
