import { Module } from '@nestjs/common';
import { HealthController } from './health.controller.ts';
import { HelloController } from './hello.controller.ts';

@Module({
  // TODO: зарегистрируй HealthController и HelloController — иначе Nest о них не узнает.
  controllers: [],
})
export class AppModule {}
