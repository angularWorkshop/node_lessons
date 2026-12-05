import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import { AppModule } from './app.module.ts';
import type { AppOptions } from './options.ts';

export type { AppOptions } from './options.ts';

/**
 * Фабрика приложения (CONTRACT.md, раздел 1): Nest на Fastify-адаптере, БЕЗ listen().
 * Сигнатуру не меняйте: по ней работает зачётный сьют. app.close() должен закрывать и базу.
 *
 * TODO здесь: глобальный ValidationPipe (whitelist, forbidNonWhitelisted, transform),
 * OpenAPI-документ (@nestjs/swagger — зависимость уже есть) на GET /openapi.json.
 */
export async function buildApp(options: AppOptions = {}): Promise<NestFastifyApplication> {
  const app = await NestFactory.create<NestFastifyApplication>(AppModule.forRoot(options), new FastifyAdapter(), {
    logger: options.logger ? ['log', 'warn', 'error'] : false,
    // Ошибка при старте — исключение, а не молчаливый process.exit (см. S8).
    abortOnError: false,
  });

  await app.init();
  await app.getHttpAdapter().getInstance().ready();
  return app;
}
