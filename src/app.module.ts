import { Module } from '@nestjs/common';
import { RoomsController } from './rooms/rooms.controller.ts';

@Module({
  controllers: [RoomsController],
  // TODO: зарегистрируй RoomsService в providers — иначе Nest не сможет внедрить его в контроллер.
})
export class AppModule {}
