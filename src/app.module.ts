import { Module } from '@nestjs/common';
import { RoomsController } from './rooms/rooms.controller.ts';

@Module({
  controllers: [RoomsController],
  // TODO: подключи фильтр глобально через DI:
  //   providers: [{ provide: APP_FILTER, useClass: AllExceptionsFilter }]   (APP_FILTER — из '@nestjs/core')
})
export class AppModule {}
