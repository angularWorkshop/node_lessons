import { Module } from '@nestjs/common';
import { RoomsController } from './rooms.controller.ts';
import { RoomsRepository } from './rooms.repository.ts';

// DatabaseModule здесь не импортируется: он глобальный.
@Module({
  controllers: [RoomsController],
  providers: [RoomsRepository],
})
export class RoomsModule {}
