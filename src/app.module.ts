import { Module } from '@nestjs/common';
import { RoomsModule } from './rooms/rooms.module.ts';
import { StatsModule } from './stats/stats.module.ts';

@Module({
  imports: [RoomsModule, StatsModule],
})
export class AppModule {}
