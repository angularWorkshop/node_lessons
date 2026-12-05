import { Controller, Get } from '@nestjs/common';
import { RoomsService } from '../rooms/rooms.service.ts';

@Controller('stats')
export class StatsController {
  constructor(private readonly rooms: RoomsService) {}

  @Get()
  stats() {
    const rooms = this.rooms.findAll();
    const largest = rooms.reduce<(typeof rooms)[number] | null>(
      (best, room) => (!best || room.capacity > best.capacity ? room : best),
      null,
    );
    return {
      rooms: rooms.length,
      totalCapacity: rooms.reduce((sum, room) => sum + room.capacity, 0),
      largest: largest?.name ?? null,
    };
  }
}
