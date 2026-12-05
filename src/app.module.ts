import { Module } from '@nestjs/common';
import { RoomsModule } from './rooms/rooms.module.ts';

@Module({
  imports: [RoomsModule],
})
export class AppModule {}
