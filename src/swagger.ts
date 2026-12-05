import type { NestFastifyApplication } from '@nestjs/platform-fastify';

/**
 * TODO: документация API.
 *   config = new DocumentBuilder().setTitle('API бронирования переговорок').setVersion('1.0').addBearerAuth().build()
 *   document = SwaggerModule.createDocument(app, config)
 *   SwaggerModule.setup('docs', app, document)   → UI на /docs, JSON на /docs-json
 * (DocumentBuilder и SwaggerModule — из '@nestjs/swagger')
 */
export function setupSwagger(_app: NestFastifyApplication): void {}
