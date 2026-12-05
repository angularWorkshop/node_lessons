import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { plainToInstance, Type } from 'class-transformer';
import { IsDate, validate } from 'class-validator';
import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { createApp } from '../src/app.factory.ts';
import { AppModule } from '../src/app.module.ts';
import { IsAfter } from '../src/bookings/is-after.validator.ts';

let app: NestFastifyApplication;
before(async () => {
  app = await createApp(AppModule);
});
after(async () => {
  await app.close();
});

const valid = {
  roomId: 1,
  title: 'Планёрка',
  startsAt: '2026-12-07T09:00:00.000Z',
  endsAt: '2026-12-07T10:30:00.000Z',
};
const post = (payload: object) => app.inject({ method: 'POST', url: '/bookings', payload });
const text = (res: { json(): { message: unknown } }) => [res.json().message].flat().join(' | ');

describe('POST /bookings: корректная бронь', () => {
  it('→ 201, даты пришли в сервис как Date (durationMinutes = 90)', async () => {
    const res = await post(valid);
    assert.equal(res.statusCode, 201);
    const body = res.json();
    assert.equal(body.durationMinutes, 90);
    assert.equal(body.startsAt, valid.startsAt);
  });

  it('с attendees из корректных email → 201', async () => {
    const res = await post({ ...valid, attendees: ['a@example.com', 'b@example.com'] });
    assert.equal(res.statusCode, 201);
    assert.deepEqual(res.json().attendees, ['a@example.com', 'b@example.com']);
  });
});

describe('POST /bookings: даты', () => {
  it('endsAt раньше startsAt → 400 «endsAt must be after startsAt»', async () => {
    const res = await post({ ...valid, endsAt: '2026-12-07T08:00:00.000Z' });
    assert.equal(res.statusCode, 400);
    assert.match(text(res), /endsAt must be after startsAt/);
  });

  it('endsAt равен startsAt → 400', async () => {
    assert.equal((await post({ ...valid, endsAt: valid.startsAt })).statusCode, 400);
  });

  it('startsAt «завтра» (не дата) → 400', async () => {
    assert.equal((await post({ ...valid, startsAt: 'завтра' })).statusCode, 400);
  });
});

describe('POST /bookings: участники и поля', () => {
  it('некорректный email в attendees → 400', async () => {
    assert.equal((await post({ ...valid, attendees: ['a@example.com', 'не-почта'] })).statusCode, 400);
  });

  it('больше 10 участников → 400', async () => {
    const attendees = Array.from({ length: 11 }, (_, i) => `u${i}@example.com`);
    assert.equal((await post({ ...valid, attendees })).statusCode, 400);
  });

  it('пустой title или roomId строкой → 400', async () => {
    assert.equal((await post({ ...valid, title: '' })).statusCode, 400);
    assert.equal((await post({ ...valid, roomId: '1' })).statusCode, 400);
  });
});

describe('@IsAfter сам по себе', () => {
  class Range {
    @Type(() => Date)
    @IsDate()
    from: Date;

    @Type(() => Date)
    @IsDate()
    @IsAfter('from')
    to: Date;
  }

  it('работает на любом классе: ошибка только когда to не позже from', async () => {
    const ok = plainToInstance(Range, { from: '2026-01-01', to: '2026-01-02' });
    const bad = plainToInstance(Range, { from: '2026-01-02', to: '2026-01-01' });
    assert.equal((await validate(ok)).length, 0);
    const errors = await validate(bad);
    assert.equal(errors.length, 1);
    assert.deepEqual(errors[0].constraints, { isAfter: 'to must be after from' });
  });
});
