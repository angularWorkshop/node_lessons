import { Module } from '@nestjs/common';
import { RoomsController } from './rooms/rooms.controller.ts';
import { RoomsService } from './rooms/rooms.service.ts';

@Module({
  controllers: [RoomsController],
  providers: [RoomsService],
})
export class AppModule {}
