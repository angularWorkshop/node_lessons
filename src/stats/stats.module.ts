import { Module } from '@nestjs/common';
import { RoomsModule } from '../rooms/rooms.module.ts';
import { StatsController } from './stats.controller.ts';

@Module({
  imports: [RoomsModule],
  controllers: [StatsController],
})
export class StatsModule {}
