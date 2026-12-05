import { Controller, Get, Param, ParseIntPipe, Query } from '@nestjs/common';
import { ParseDayPipe, type DayRange } from './parse-day.pipe.ts';
import { RoomByIdPipe } from './room-by-id.pipe.ts';
import { RoomsService, type Room } from './rooms.service.ts';

@Controller('rooms')
export class RoomsController {
  constructor(private readonly rooms: RoomsService) {}

  /** GET /rooms/1/schedule?date=2026-12-07 — брони комнаты за сутки. */
  @Get(':id/schedule')
  schedule(
    @Param('id', ParseIntPipe, RoomByIdPipe) room: Room, // пайпы выполняются по очереди
    @Query('date', ParseDayPipe) range: DayRange,
  ) {
    const bookings = this.rooms.bookingsOf(room.id, range.from, range.to);
    return { room: room.name, date: range.day, bookings: bookings.map((b) => b.title) };
  }
}
