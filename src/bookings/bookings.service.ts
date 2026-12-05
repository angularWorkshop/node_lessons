import { ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { and, asc, eq, gt, lt } from 'drizzle-orm';
import { DB, type Db } from '../db/db.ts';
import { bookingAttendees, bookings, rooms } from '../db/schema.ts';
import type { CreateBookingDto } from './create-booking.dto.ts';

@Injectable()
export class BookingsService {
  constructor(@Inject(DB) private readonly db: Db) {}

  list(roomId: number) {
    return this.db.select().from(bookings).where(eq(bookings.roomId, roomId)).orderBy(asc(bookings.startsAt));
  }

  /**
   * Проверка «комната свободна» и вставка — в ОДНОЙ транзакции. Внутри — только tx, не this.db:
   * запрос через this.db ушёл бы мимо транзакции.
   */
  create(dto: CreateBookingDto) {
    return this.db.transaction(async (tx) => {
      const [room] = await tx.select({ id: rooms.id }).from(rooms).where(eq(rooms.id, dto.roomId));
      if (!room) throw new NotFoundException(`Комната ${dto.roomId} не найдена`);

      // Интервалы [a, b) и [c, d) пересекаются, если a < d и c < b.
      const overlapping = await tx
        .select({ id: bookings.id })
        .from(bookings)
        .where(and(eq(bookings.roomId, dto.roomId), lt(bookings.startsAt, dto.endsAt), gt(bookings.endsAt, dto.startsAt)));
      if (overlapping.length) throw new ConflictException('Комната на это время уже занята');

      const [booking] = await tx
        .insert(bookings)
        .values({ roomId: dto.roomId, title: dto.title, startsAt: dto.startsAt, endsAt: dto.endsAt })
        .returning();
      const attendees = dto.attendees ?? [];
      if (attendees.length) {
        await tx.insert(bookingAttendees).values(attendees.map((email) => ({ bookingId: booking.id, email })));
      }
      return { ...booking, attendees };
    });
  }
}
