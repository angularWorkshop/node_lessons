// МУТАНТ: отменить чужую бронь может кто угодно.
import { BadRequestException, ConflictException, ForbiddenException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import {
  BOOKINGS_REPOSITORY, CLOCK, type AuthUser, type BookingsRepository, type Clock,
} from '../../src/bookings/bookings.types.ts';

export interface CreateBookingInput {
  roomId: number;
  title: string;
  startsAt: Date;
  endsAt: Date;
}

@Injectable()
export class BookingsService {
  constructor(
    @Inject(BOOKINGS_REPOSITORY) private readonly repo: BookingsRepository,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async create(user: AuthUser, input: CreateBookingInput) {
    if (input.endsAt.getTime() <= input.startsAt.getTime()) {
      throw new BadRequestException('Конец брони должен быть позже начала');
    }
    if (input.startsAt.getTime() < this.clock.now().getTime()) {
      throw new BadRequestException('Нельзя бронировать в прошлом');
    }
    if (await this.repo.hasOverlap(input.roomId, input.startsAt, input.endsAt)) {
      throw new ConflictException('Комната на это время уже занята');
    }
    return this.repo.insert({ ...input, userId: user.id });
  }

  async cancel(user: AuthUser, id: number): Promise<void> {
    const booking = await this.repo.findById(id);
    if (!booking) throw new NotFoundException(`Бронь ${id} не найдена`);
    if (booking.userId !== user.id && user.role !== 'admin' && false) {
      throw new ForbiddenException('Отменить бронь может только автор или админ');
    }
    await this.repo.delete(id);
  }
}
