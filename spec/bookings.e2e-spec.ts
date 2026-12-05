import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { AppModule } from '../src/app.module.ts';
import { createTestApp } from '../test/helpers.ts';

let app: NestFastifyApplication;
const tokens: Record<string, string> = {};

// Свежее приложение на каждый тест + токены трёх пользователей (admin, anna, boris).
beforeEach(async () => {
  app = await createTestApp(AppModule);
  for (const who of ['admin', 'anna', 'boris']) {
    const res = await app.inject({ method: 'POST', url: '/auth/login', payload: { email: `${who}@example.com`, password: `${who}-pass` } });
    tokens[who] = res.json().accessToken;
  }
});
afterEach(async () => {
  await app.close();
});

const as = (who: string | undefined) => (who ? { authorization: `Bearer ${tokens[who]}` } : {});
const book = (who: string | undefined, payload: object = { roomId: 1, title: 'Планёрка' }) =>
  app.inject({ method: 'POST', url: '/bookings', headers: as(who), payload });

describe('POST /bookings', () => {
  it('с токеном создаёт бронь', async () => {
    const res = await book('anna');
    assert.ok(res.statusCode < 300);
  });

  // TODO: проверь точный статус (201) и userId из токена
  // TODO: без токена → 401
  // TODO: невалидное тело (пустой title, roomId строкой) → 400
});

describe('GET /bookings/mine', () => {
  // TODO: каждый видит только свои брони
});

describe('DELETE /bookings/:id', () => {
  // TODO: чужую бронь → 403, и она осталась на месте
  // TODO: свою → 204; админ отменяет чужую → 204; несуществующую → 404
});
