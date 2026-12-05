import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { Reflector } from '@nestjs/core';
import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { createApp } from '../src/app.factory.ts';
import { AppModule } from '../src/app.module.ts';
import { Roles } from '../src/auth/roles.decorator.ts';
import { RoomsController } from '../src/rooms/rooms.controller.ts';

let app: NestFastifyApplication;
const tokens: Record<string, string> = {};
before(async () => {
  app = await createApp(AppModule);
  for (const [who, password] of [['admin', 'admin-pass'], ['anna', 'anna-pass']]) {
    const res = await app.inject({ method: 'POST', url: '/auth/login', payload: { email: `${who}@example.com`, password } });
    tokens[who] = res.json().accessToken;
  }
});
after(async () => {
  await app.close();
});

const call = (method: 'GET' | 'POST', url: string, who?: string, payload?: object) =>
  app.inject({ method, url, payload, headers: who ? { authorization: `Bearer ${tokens[who]}` } : {} });

describe('декоратор @Roles', () => {
  it('сохраняет роли в метаданных метода (Reflector.createDecorator)', () => {
    assert.deepEqual(new Reflector().get(Roles, RoomsController.prototype.create), ['admin']);
  });
});

describe('RolesGuard на /rooms', () => {
  it('GET /rooms без @Roles доступен любому вошедшему', async () => {
    assert.equal((await call('GET', '/rooms', 'anna')).statusCode, 200);
  });

  it('POST /rooms обычным пользователем → 403', async () => {
    const res = await call('POST', '/rooms', 'anna', { name: 'Альфа', capacity: 4 });
    assert.equal(res.statusCode, 403);
  });

  it('POST /rooms админом → 201', async () => {
    const res = await call('POST', '/rooms', 'admin', { name: 'Альфа', capacity: 4 });
    assert.equal(res.statusCode, 201);
  });

  it('POST /rooms без токена → 401, а не 403 (AuthGuard раньше RolesGuard)', async () => {
    assert.equal((await call('POST', '/rooms', undefined, { name: 'Бета', capacity: 4 })).statusCode, 401);
  });
});

describe('роли на уровне контроллера', () => {
  it('@Roles на классе: /admin/stats — админу 200, пользователю 403', async () => {
    assert.equal((await call('GET', '/admin/stats', 'admin')).statusCode, 200);
    assert.equal((await call('GET', '/admin/stats', 'anna')).statusCode, 403);
  });

  it('@Roles на методе перекрывает класс: /admin/ping пользователю 200', async () => {
    assert.equal((await call('GET', '/admin/ping', 'anna')).statusCode, 200);
  });
});
