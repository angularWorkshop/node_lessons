import { Module } from '@nestjs/common';
import { BookingsService } from './bookings.service.ts';
import { BOOKINGS_REPOSITORY, CLOCK } from './bookings.types.ts';
import { InMemoryBookingsRepository } from './in-memory-bookings.repository.ts';

@Module({
  providers: [
    BookingsService,
    { provide: BOOKINGS_REPOSITORY, useClass: InMemoryBookingsRepository },
    { provide: CLOCK, useValue: { now: () => new Date() } },
  ],
  exports: [BookingsService],
})
export class BookingsModule {}
