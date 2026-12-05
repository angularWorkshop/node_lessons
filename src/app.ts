import 'reflect-metadata';
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module.ts';
import { validationException } from './common/validation.ts';
import type { AppOptions } from './options.ts';

export type { AppOptions } from './options.ts';

/**
 * Фабрика приложения (контракт S9): Nest на Fastify-адаптере, база + миграции, БЕЗ listen().
 * server.ts слушает порт, зачётный сьют зовёт inject(). close() закрывает и базу (OnApplicationShutdown).
 */
export async function buildApp(options: AppOptions = {}): Promise<NestFastifyApplication> {
  const app = await NestFactory.create<NestFastifyApplication>(AppModule.forRoot(options), new FastifyAdapter(), {
    logger: options.logger ? ['log', 'warn', 'error'] : false,
    abortOnError: false,
  });
  // exceptionFactory: details — объекты { field, message }, а не строки class-validator (как в теме 42).
  app.useGlobalPipes(
    new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true, exceptionFactory: validationException }),
  );

  // OpenAPI из декораторов. Swagger UI не подключаем (ему нужен @fastify/static) — только JSON.
  const document = SwaggerModule.createDocument(
    app,
    new DocumentBuilder().setTitle('API бронирования переговорок').setVersion('1.0.0').addBearerAuth().build(),
  );
  // Маршрут прямо в Fastify: мимо guard'ов Nest, то есть публичный.
  app.getHttpAdapter().getInstance().get('/openapi.json', async () => document);

  await app.init();
  await app.getHttpAdapter().getInstance().ready();
  return app;
}
