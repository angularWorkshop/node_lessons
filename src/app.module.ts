import { Module } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { LoggingInterceptor } from './logging/logging.interceptor.ts';
import { REQUEST_LOG, type RequestLog } from './logging/request-log.ts';
import { RoomsController } from './rooms.controller.ts';

@Module({
  controllers: [RoomsController],
  providers: [
    // useFactory, а не useValue: [] — литерал в декораторе один на все экземпляры приложения.
    { provide: REQUEST_LOG, useFactory: (): RequestLog => [] },
    { provide: APP_INTERCEPTOR, useClass: LoggingInterceptor },
  ],
})
export class AppModule {}
