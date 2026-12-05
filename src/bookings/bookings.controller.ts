import { Body, Controller, Get, ParseIntPipe, Post, Query } from '@nestjs/common';
import { BookingsService } from './bookings.service.ts';
import { CreateBookingDto } from './create-booking.dto.ts';

@Controller('bookings')
export class BookingsController {
  constructor(private readonly bookings: BookingsService) {}

  @Get()
  list(@Query('roomId', ParseIntPipe) roomId: number) {
    return this.bookings.list(roomId);
  }

  @Post()
  create(@Body() dto: CreateBookingDto) {
    return this.bookings.create(dto);
  }
}
