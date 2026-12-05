import { Module } from '@nestjs/common';
import { RoomsController } from './rooms/rooms.controller.ts';
import { RoomsService } from './rooms/rooms.service.ts';

// TODO: корневой модуль должен только собирать фичи: imports: [RoomsModule, StatsModule].
// Свои controllers/providers ему не нужны.
@Module({
  controllers: [RoomsController],
  providers: [RoomsService],
})
export class AppModule {}
