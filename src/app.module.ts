import { Module } from '@nestjs/common';
import { HealthController } from './health.controller.ts';
import { HelloController } from './hello.controller.ts';

@Module({
  controllers: [HealthController, HelloController],
})
export class AppModule {}
