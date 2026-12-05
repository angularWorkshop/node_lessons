import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { BadRequestException, ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { BookingsService } from '../src/bookings/bookings.service.ts';
import { BOOKINGS_REPOSITORY, CLOCK, type AuthUser, type Booking, type NewBooking } from '../src/bookings/bookings.types.ts';

const NOW = new Date('2026-12-07T08:00:00.000Z');
const anna: AuthUser = { id: 2, role: 'user' };
const boris: AuthUser = { id: 3, role: 'user' };
const admin: AuthUser = { id: 1, role: 'admin' };
const at = (time: string) => new Date(`2026-12-07T${time}:00.000Z`);

/** Фейковый репозиторий: хранит брони в массиве и запоминает, что в него вставляли. */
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
  const moduleRef = await Test.createTestingModule({
    providers: [
      BookingsService,
      { provide: BOOKINGS_REPOSITORY, useValue: repo },
      { provide: CLOCK, useValue: { now: () => NOW } },
    ],
  }).compile();
  service = moduleRef.get(BookingsService);
});

describe('BookingsService.create', () => {
  it('свободное время в будущем → бронь с владельцем', async () => {
    const booking = await service.create(anna, { roomId: 1, title: 'Планёрка', startsAt: at('09:00'), endsAt: at('10:00') });
    assert.equal(booking.userId, anna.id);
    assert.equal(repo.bookings.length, 1);
  });

  it('конец раньше начала или равен ему → BadRequestException', async () => {
    await assert.rejects(service.create(anna, { roomId: 1, title: 'x', startsAt: at('10:00'), endsAt: at('09:00') }), BadRequestException);
    await assert.rejects(service.create(anna, { roomId: 1, title: 'x', startsAt: at('10:00'), endsAt: at('10:00') }), BadRequestException);
  });

  it('начало раньше «сейчас» по часам → BadRequestException', async () => {
    await assert.rejects(service.create(anna, { roomId: 1, title: 'x', startsAt: at('07:00'), endsAt: at('07:30') }), BadRequestException);
  });

  it('пересечение с бронью той же комнаты → ConflictException, ничего не вставлено', async () => {
    await service.create(anna, { roomId: 1, title: 'a', startsAt: at('09:00'), endsAt: at('10:00') });
    await assert.rejects(service.create(boris, { roomId: 1, title: 'b', startsAt: at('09:30'), endsAt: at('10:30') }), ConflictException);
    assert.equal(repo.bookings.length, 1);
  });
});

describe('BookingsService.cancel', () => {
  it('несуществующая бронь → NotFoundException', async () => {
    await assert.rejects(service.cancel(anna, 42), NotFoundException);
  });

  it('чужую бронь отменить нельзя, свою — можно', async () => {
    const booking = await service.create(anna, { roomId: 1, title: 'a', startsAt: at('09:00'), endsAt: at('10:00') });
    await assert.rejects(service.cancel(boris, booking.id), ForbiddenException);
    assert.equal(repo.bookings.length, 1);
    await service.cancel(anna, booking.id);
    assert.equal(repo.bookings.length, 0);
  });

  it('админ отменяет чужую бронь', async () => {
    const booking = await service.create(anna, { roomId: 1, title: 'a', startsAt: at('09:00'), endsAt: at('10:00') });
    await service.cancel(admin, booking.id);
    assert.equal(repo.bookings.length, 0);
  });
});
