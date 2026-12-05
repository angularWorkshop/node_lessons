import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { JwtService } from '@nestjs/jwt';
import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { createApp } from '../src/app.factory.ts';
import { AppModule } from '../src/app.module.ts';

let app: NestFastifyApplication;
before(async () => {
  app = await createApp(AppModule);
});
after(async () => {
  await app.close();
});

const login = (email: string, password: string) =>
  app.inject({ method: 'POST', url: '/auth/login', payload: { email, password } });
const me = (authorization?: string) =>
  app.inject({ method: 'GET', url: '/auth/me', headers: authorization ? { authorization } : {} });

describe('POST /auth/login', () => {
  it('верные данные → 200 { accessToken } — JWT из трёх частей', async () => {
    const res = await login('anna@example.com', 'anna-pass');
    assert.equal(res.statusCode, 200);
    assert.equal(res.json().accessToken.split('.').length, 3);
  });

  it('в токене sub, email и role пользователя', async () => {
    const { accessToken } = (await login('admin@example.com', 'admin-pass')).json();
    const payload = await app.get(JwtService).verifyAsync(accessToken);
    assert.deepEqual([payload.sub, payload.email, payload.role], [1, 'admin@example.com', 'admin']);
    assert.ok(payload.exp - payload.iat === 15 * 60, 'токен живёт 15 минут');
  });

  it('неверный пароль и неизвестный email → одинаковый 401', async () => {
    const wrong = await login('anna@example.com', 'nope');
    const unknown = await login('ghost@example.com', 'anna-pass');
    assert.equal(wrong.statusCode, 401);
    assert.equal(unknown.statusCode, 401);
    assert.equal(wrong.json().message, unknown.json().message);
  });
});

describe('AuthGuard на GET /auth/me', () => {
  it('без заголовка Authorization → 401', async () => {
    assert.equal((await me()).statusCode, 401);
  });

  it('мусор вместо токена или не Bearer → 401', async () => {
    assert.equal((await me('Bearer abc.def.ghi')).statusCode, 401);
    const { accessToken } = (await login('anna@example.com', 'anna-pass')).json();
    assert.equal((await me(`Basic ${accessToken}`)).statusCode, 401);
  });

  it('токен, подписанный чужим секретом → 401', async () => {
    const forged = await new JwtService({ secret: 'чужой секрет' }).signAsync({ sub: 1, email: 'admin@example.com', role: 'admin' });
    assert.equal((await me(`Bearer ${forged}`)).statusCode, 401);
  });

  it('просроченный токен → 401', async () => {
    const expired = await app.get(JwtService).signAsync({ sub: 2, email: 'anna@example.com', role: 'user' }, { expiresIn: -10 });
    assert.equal((await me(`Bearer ${expired}`)).statusCode, 401);
  });

  it('валидный токен → 200 и request.user = { id, email, role }', async () => {
    const { accessToken } = (await login('anna@example.com', 'anna-pass')).json();
    const res = await me(`Bearer ${accessToken}`);
    assert.equal(res.statusCode, 200);
    assert.deepEqual(res.json(), { id: 2, email: 'anna@example.com', role: 'user' });
  });
});
