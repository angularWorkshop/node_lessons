import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { createApp } from '../src/app.factory.ts';
import { AppModule } from '../src/app.module.ts';
import { ParseDayPipe } from '../src/rooms/parse-day.pipe.ts';

let app: NestFastifyApplication;
before(async () => {
  app = await createApp(AppModule);
});
after(async () => {
  await app.close();
});

const schedule = (id: string, date?: string) =>
  app.inject({ method: 'GET', url: `/rooms/${id}/schedule`, query: date === undefined ? {} : { date } });

describe('ParseDayPipe сам по себе', () => {
  it("'2026-12-07' → сутки по UTC", () => {
    const range = new ParseDayPipe().transform('2026-12-07');
    assert.equal(range.day, '2026-12-07');
    assert.equal(range.from.toISOString(), '2026-12-07T00:00:00.000Z');
    assert.equal(range.to.toISOString(), '2026-12-08T00:00:00.000Z');
  });

  it('кривые значения бросают исключение', () => {
    for (const bad of ['07.12.2026', '2026-13-01', '2026-02-30', undefined]) {
      assert.throws(() => new ParseDayPipe().transform(bad), String(bad));
    }
  });
});

describe('GET /rooms/:id/schedule', () => {
  it('брони комнаты только за указанный день', async () => {
    const res = await schedule('1', '2026-12-07');
    assert.equal(res.statusCode, 200);
    assert.deepEqual(res.json(), { room: 'Альфа', date: '2026-12-07', bookings: ['Планёрка', 'Ретро'] });
  });

  it('другая комната — свои брони', async () => {
    assert.deepEqual((await schedule('2', '2026-12-07')).json().bookings, ['Собеседование']);
  });

  it('нет date или кривой формат → 400', async () => {
    assert.equal((await schedule('1')).statusCode, 400);
    assert.equal((await schedule('1', '07.12.2026')).statusCode, 400);
    assert.equal((await schedule('1', '2026-02-30')).statusCode, 400);
  });

  it('несуществующая комната → 404 от RoomByIdPipe', async () => {
    const res = await schedule('99', '2026-12-07');
    assert.equal(res.statusCode, 404);
    assert.equal(res.json().message, 'Комната 99 не найдена');
  });

  it('id не число → 400 от ParseIntPipe (он стоит раньше RoomByIdPipe)', async () => {
    assert.equal((await schedule('abc', '2026-12-07')).statusCode, 400);
  });
});
