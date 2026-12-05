import { Inject, Injectable } from '@nestjs/common';
import { asc, eq } from 'drizzle-orm';
import { DB, type Db } from '../db/db.ts';
import { bookingAttendees, bookings } from '../db/schema.ts';
import type { CreateBookingDto } from './create-booking.dto.ts';

@Injectable()
export class BookingsService {
  constructor(@Inject(DB) private readonly db: Db) {}

  list(roomId: number) {
    return this.db.select().from(bookings).where(eq(bookings.roomId, roomId)).orderBy(asc(bookings.startsAt));
  }

  /**
   * TODO: сейчас бронь вставляется без проверок и без транзакции.
   *
   * Оберни всё в this.db.transaction(async (tx) => { ... }) и внутри используй ТОЛЬКО tx:
   *  1. комнаты dto.roomId нет → NotFoundException(`Комната ${dto.roomId} не найдена`)
   *  2. есть бронь этой комнаты, пересекающаяся по времени → ConflictException
   *     (пересекаются, если bookings.startsAt < dto.endsAt И bookings.endsAt > dto.startsAt:
   *      and(eq(...), lt(...), gt(...)) из 'drizzle-orm')
   *  3. вставить бронь (returning()), затем участников в booking_attendees
   *  4. вернуть { ...booking, attendees }
   * Если вставка участников упадёт, транзакция откатится и брони тоже не останется.
   */
  async create(dto: CreateBookingDto) {
    const [booking] = await this.db
      .insert(bookings)
      .values({ roomId: dto.roomId, title: dto.title, startsAt: dto.startsAt, endsAt: dto.endsAt })
      .returning();
    const attendees = dto.attendees ?? [];
    if (attendees.length) {
      await this.db.insert(bookingAttendees).values(attendees.map((email) => ({ bookingId: booking.id, email })));
    }
    return { ...booking, attendees };
  }
}
