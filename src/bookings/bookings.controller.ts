import { Body, Controller, Post } from '@nestjs/common';
import { BookingsService } from './bookings.service.ts';
import { CreateBookingDto } from './create-booking.dto.ts';

@Controller('bookings')
export class BookingsController {
  constructor(private readonly bookings: BookingsService) {}

  @Post()
  create(@Body() dto: CreateBookingDto) {
    return this.bookings.create(dto);
  }
}
