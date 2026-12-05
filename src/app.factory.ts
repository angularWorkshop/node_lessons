import 'reflect-metadata';
import { ValidationPipe, type Type } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import { ValidationFailedException } from './errors/validation-failed.exception.ts';

/**
 * Собирает Nest-приложение на Fastify-адаптере, но НЕ слушает порт.
 * server.ts вызывает listen() для превью, тесты — app.inject() без сети.
 * abortOnError: false — ошибка при старте бросается исключением, а не роняет процесс.
 */
export async function createApp(
  module: Type<unknown>,
  options: { logger?: boolean } = {},
): Promise<NestFastifyApplication> {
  const app = await NestFactory.create<NestFastifyApplication>(module, new FastifyAdapter(), {
    logger: options.logger ? ['log', 'warn', 'error'] : false,
    abortOnError: false,
  });
  return setupApp(app);
}

/** Общая донастройка: её же вызывает test/helpers.ts для приложений из Test.createTestingModule. */
export async function setupApp(app: NestFastifyApplication): Promise<NestFastifyApplication> {
  configureApp(app);
  await app.init();
  await app.getHttpAdapter().getInstance().ready();
  return app;
}

/**
 * Глобальные настройки приложения: валидация тел и query по DTO (тема 3).
 * exceptionFactory: вместо склеенных строк фильтр получает исходные ValidationError (см. errors/).
 */
export function configureApp(app: NestFastifyApplication): void {
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      exceptionFactory: (errors) => new ValidationFailedException(errors),
    }),
  );
}
