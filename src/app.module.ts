import { Module } from '@nestjs/common';
import { REQUEST_LOG, type RequestLog } from './logging/request-log.ts';
import { RoomsController } from './rooms.controller.ts';

@Module({
  controllers: [RoomsController],
  providers: [
    // useFactory, а не useValue: [] — литерал в декораторе один на все экземпляры приложения.
    { provide: REQUEST_LOG, useFactory: (): RequestLog => [] },
    // TODO: подключи interceptor глобально: { provide: APP_INTERCEPTOR, useClass: LoggingInterceptor }
    //       (APP_INTERCEPTOR — из '@nestjs/core')
  ],
})
export class AppModule {}
