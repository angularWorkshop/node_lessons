export interface AuthUser {
  id: number;
  role: 'admin' | 'user';
}

export interface Booking {
  id: number;
  roomId: number;
  title: string;
  startsAt: Date;
  endsAt: Date;
  userId: number;
}

export type NewBooking = Omit<Booking, 'id'>;

export interface BookingsRepository {
  hasOverlap(roomId: number, startsAt: Date, endsAt: Date): Promise<boolean>;
  insert(data: NewBooking): Promise<Booking>;
  findById(id: number): Promise<Booking | undefined>;
  delete(id: number): Promise<void>;
}

export interface Clock {
  now(): Date;
}

export const BOOKINGS_REPOSITORY = Symbol('BOOKINGS_REPOSITORY');
export const CLOCK = Symbol('CLOCK');
