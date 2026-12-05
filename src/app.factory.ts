import 'reflect-metadata';
import type { Type } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';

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

/** Глобальные настройки приложения (пайпы, фильтры, интерсепторы) — появятся в следующих темах. */
// TODO: включи глобальный ValidationPipe:
//   app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
// (ValidationPipe импортируй из @nestjs/common)
export function configureApp(_app: NestFastifyApplication): void {}
