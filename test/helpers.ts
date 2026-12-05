import { type Type } from '@nestjs/common';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import { Test, type TestingModuleBuilder } from '@nestjs/testing';
import { setupApp } from '../src/app.factory.ts';

/**
 * Приложение для e2e-тестов: тот же модуль, что в server.ts, но через Test.createTestingModule —
 * чтобы можно было подменить провайдеры (override) до старта.
 */
export async function createTestApp(
  module: Type<unknown>,
  override: (builder: TestingModuleBuilder) => TestingModuleBuilder = (b) => b,
): Promise<NestFastifyApplication> {
  const moduleRef = await override(Test.createTestingModule({ imports: [module] })).compile();
  const app = moduleRef.createNestApplication<NestFastifyApplication>(new FastifyAdapter(), {
    logger: false,
    abortOnError: false,
  });
  return setupApp(app);
}
