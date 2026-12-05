import { Module } from '@nestjs/common';
import { BookingsController } from './bookings/bookings.controller.ts';
import { BookingsService } from './bookings/bookings.service.ts';

@Module({
  controllers: [BookingsController],
  providers: [BookingsService],
})
export class AppModule {}
