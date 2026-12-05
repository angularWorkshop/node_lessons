import { Injectable } from '@nestjs/common';

export interface Room {
  id: number;
  name: string;
}

export interface Booking {
  id: number;
  roomId: number;
  title: string;
  startsAt: Date;
  endsAt: Date;
}

/** Данные в памяти: две комнаты и несколько броней на разные дни. */
@Injectable()
export class RoomsService {
  private readonly rooms: Room[] = [
    { id: 1, name: 'Альфа' },
    { id: 2, name: 'Бета' },
  ];

  private readonly bookings: Booking[] = [
    { id: 1, roomId: 1, title: 'Планёрка', startsAt: new Date('2026-12-07T09:00:00Z'), endsAt: new Date('2026-12-07T09:30:00Z') },
    { id: 2, roomId: 1, title: 'Ретро', startsAt: new Date('2026-12-07T15:00:00Z'), endsAt: new Date('2026-12-07T16:00:00Z') },
    { id: 3, roomId: 1, title: 'Демо', startsAt: new Date('2026-12-08T10:00:00Z'), endsAt: new Date('2026-12-08T11:00:00Z') },
    { id: 4, roomId: 2, title: 'Собеседование', startsAt: new Date('2026-12-07T12:00:00Z'), endsAt: new Date('2026-12-07T13:00:00Z') },
  ];

  findOne(id: number): Room | undefined {
    return this.rooms.find((r) => r.id === id);
  }

  bookingsOf(roomId: number, from: Date, to: Date): Booking[] {
    return this.bookings.filter((b) => b.roomId === roomId && b.startsAt < to && b.endsAt > from);
  }
}
