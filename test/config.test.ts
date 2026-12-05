import { describe, it, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { JwtService } from '@nestjs/jwt';
import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { createApp } from '../src/app.factory.ts';
import { validateEnv } from '../src/config/env.validation.ts';

const SECRET = 'test-secret-0123456789abcdef';
let app: NestFastifyApplication | undefined;
afterEach(async () => {
  await app?.close();
  app = undefined;
});

/**
 * ConfigModule.forRoot читает окружение в момент импорта app.module.ts. Поэтому сначала
 * задаём process.env, потом импортируем модуль (каждый раз заново — через ?v=N в адресе).
 */
let version = 0;
async function appWithEnv(env: Record<string, string | undefined>) {
  for (const key of ['JWT_SECRET', 'PORT', 'BOOKING_MAX_HOURS']) delete process.env[key];
  Object.assign(process.env, env);
  const { AppModule } = await import(`../src/app.module.ts?v=${++version}`);
  return createApp(AppModule);
}

describe('validateEnv', () => {
  it('строки из окружения → числа, значения по умолчанию подставлены', () => {
    const env = validateEnv({ JWT_SECRET: SECRET, BOOKING_MAX_HOURS: '6' });
    assert.equal(env.JWT_SECRET, SECRET);
    assert.equal(env.BOOKING_MAX_HOURS, 6);
    assert.equal(env.PORT, 3000);
  });

  it('нет JWT_SECRET или он короче 16 символов → ошибка с именем переменной', () => {
    assert.throws(() => validateEnv({}), /JWT_SECRET/);
    assert.throws(() => validateEnv({ JWT_SECRET: 'short' }), /JWT_SECRET/);
  });

  it('BOOKING_MAX_HOURS = abc или 25 → ошибка', () => {
    assert.throws(() => validateEnv({ JWT_SECRET: SECRET, BOOKING_MAX_HOURS: 'abc' }), /BOOKING_MAX_HOURS/);
    assert.throws(() => validateEnv({ JWT_SECRET: SECRET, BOOKING_MAX_HOURS: '25' }), /BOOKING_MAX_HOURS/);
  });
});

describe('ConfigModule в приложении', () => {
  it('без JWT_SECRET приложение не стартует', async () => {
    await assert.rejects(appWithEnv({}));
  });

  it('BOOKING_MAX_HOURS=2 → GET /config/public и лимит брони', async () => {
    app = await appWithEnv({ JWT_SECRET: SECRET, BOOKING_MAX_HOURS: '2' });
    assert.deepEqual((await app.inject({ method: 'GET', url: '/config/public' })).json(), { maxBookingHours: 2 });
    const book = (endsAt: string) =>
      app!.inject({ method: 'POST', url: '/bookings', payload: { startsAt: '2026-12-07T09:00:00Z', endsAt } });
    assert.equal((await book('2026-12-07T11:00:00Z')).statusCode, 201);
    assert.equal((await book('2026-12-07T12:00:00Z')).statusCode, 400);
  });

  it('JWT подписан секретом из окружения (JwtModule.registerAsync)', async () => {
    app = await appWithEnv({ JWT_SECRET: SECRET });
    const { accessToken } = (await app.inject({ method: 'GET', url: '/token' })).json();
    const payload = await new JwtService({ secret: SECRET }).verifyAsync(accessToken);
    assert.equal(payload.sub, 1);
  });
});
