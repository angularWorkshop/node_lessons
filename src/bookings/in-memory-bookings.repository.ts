import { Injectable } from '@nestjs/common';
import type { Booking, BookingsRepository, NewBooking } from './bookings.types.ts';

@Injectable()
export class InMemoryBookingsRepository implements BookingsRepository {
  private bookings: Booking[] = [];

  async hasOverlap(roomId: number, startsAt: Date, endsAt: Date) {
    return this.bookings.some((b) => b.roomId === roomId && b.startsAt < endsAt && b.endsAt > startsAt);
  }

  async insert(data: NewBooking) {
    const booking = { id: this.bookings.length + 1, ...data };
    this.bookings.push(booking);
    return booking;
  }

  async findById(id: number) {
    return this.bookings.find((b) => b.id === id);
  }

  async delete(id: number) {
    this.bookings = this.bookings.filter((b) => b.id !== id);
  }
}
