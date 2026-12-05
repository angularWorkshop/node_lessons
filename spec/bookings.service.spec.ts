import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { Test } from '@nestjs/testing';
import { BookingsService } from '../src/bookings/bookings.service.ts';
import { BOOKINGS_REPOSITORY, CLOCK, type AuthUser, type Booking, type NewBooking } from '../src/bookings/bookings.types.ts';

const NOW = new Date('2026-12-07T08:00:00.000Z');
const anna: AuthUser = { id: 2, role: 'user' };
const boris: AuthUser = { id: 3, role: 'user' };
const admin: AuthUser = { id: 1, role: 'admin' };
const at = (time: string) => new Date(`2026-12-07T${time}:00.000Z`);

/** Фейковый репозиторий: хранит брони в массиве — по нему видно, что сервис записал. */
class FakeRepo {
  bookings: Booking[] = [];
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

let service: BookingsService;
let repo: FakeRepo;

beforeEach(async () => {
  repo = new FakeRepo();
  // Модуль только с сервисом и подменёнными зависимостями: никакой БД и HTTP.
  const moduleRef = await Test.createTestingModule({
    providers: [
      BookingsService,
      { provide: BOOKINGS_REPOSITORY, useValue: repo },
      { provide: CLOCK, useValue: { now: () => NOW } }, // «сейчас» всегда 08:00 7 декабря
    ],
  }).compile();
  service = moduleRef.get(BookingsService);
});

describe('BookingsService.create', () => {
  it('свободное время в будущем → бронь создана', async () => {
    await service.create(anna, { roomId: 1, title: 'Планёрка', startsAt: at('09:00'), endsAt: at('10:00') });
    assert.equal(repo.bookings.length, 1);
  });

  // TODO: владелец брони — текущий пользователь (userId)
  // TODO: конец раньше начала или РАВЕН ему → BadRequestException   (assert.rejects(promise, BadRequestException))
  // TODO: начало раньше «сейчас» (по CLOCK) → BadRequestException
  // TODO: пересечение с бронью той же комнаты → ConflictException
});

describe('BookingsService.cancel', () => {
  // TODO: несуществующая бронь → NotFoundException
  // TODO: чужую бронь пользователь отменить не может (ForbiddenException), бронь осталась
  // TODO: свою — может; админ — может отменить чужую
  void boris;
  void admin;
});
