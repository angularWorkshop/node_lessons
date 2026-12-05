import { Module } from '@nestjs/common';
import { BookingsModule } from './bookings/bookings.module.ts';

@Module({
  imports: [BookingsModule],
})
export class AppModule {}
