import { Module } from '@nestjs/common';
import { RoomsController } from './rooms/rooms.controller.ts';

@Module({
  controllers: [RoomsController],
})
export class AppModule {}
