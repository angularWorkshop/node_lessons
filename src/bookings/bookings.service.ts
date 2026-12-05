import { Injectable } from '@nestjs/common';
import type { CreateBookingDto } from './create-booking.dto.ts';

@Injectable()
export class BookingsService {
  private nextId = 1;

  create(dto: CreateBookingDto) {
    // getTime() есть только у Date: если трансформации не было, тут будет TypeError → 500.
    const durationMinutes = (dto.endsAt.getTime() - dto.startsAt.getTime()) / 60_000;
    return { id: this.nextId++, ...dto, attendees: dto.attendees ?? [], durationMinutes };
  }
}
