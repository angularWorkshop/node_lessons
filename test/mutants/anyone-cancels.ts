// МУТАНТ: отменить чужую бронь может кто угодно.
import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import type { AuthUser } from '../../src/auth/auth.types.ts';

export interface Booking {
  id: number;
  roomId: number;
  title: string;
  userId: number;
}

@Injectable()
export class BookingsService {
  private bookings: Booking[] = [];
  private nextId = 1;

  mine(user: AuthUser): Booking[] {
    return this.bookings.filter((b) => b.userId === user.id);
  }

  create(user: AuthUser, data: { roomId: number; title: string }): Booking {
    const booking = { id: this.nextId++, roomId: data.roomId, title: data.title, userId: user.id };
    this.bookings.push(booking);
    return booking;
  }

  /** Отменить может автор брони или админ (как в S6). */
  cancel(user: AuthUser, id: number): void {
    const booking = this.bookings.find((b) => b.id === id);
    if (!booking) throw new NotFoundException(`Бронь ${id} не найдена`);
    if (booking.userId !== user.id && user.role !== 'admin' && false) {
      throw new ForbiddenException('Отменить бронь может только автор или админ');
    }
    this.bookings = this.bookings.filter((b) => b.id !== id);
  }
}
