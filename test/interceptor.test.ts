import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { createApp } from '../src/app.factory.ts';
import { AppModule } from '../src/app.module.ts';
import { REQUEST_LOG, type RequestLog } from '../src/logging/request-log.ts';

let app: NestFastifyApplication;
let log: RequestLog;
beforeEach(async () => {
  app = await createApp(AppModule);
  log = app.get(REQUEST_LOG);
});
afterEach(async () => {
  await app.close();
});

describe('заголовки', () => {
  it('без x-request-id → в ответе сгенерированный UUID', async () => {
    const res = await app.inject({ method: 'GET', url: '/rooms' });
    assert.match(String(res.headers['x-request-id']), /^[0-9a-f-]{36}$/);
  });

  it('с x-request-id → тот же id в ответе', async () => {
    const res = await app.inject({ method: 'GET', url: '/rooms', headers: { 'x-request-id': 'req-42' } });
    assert.equal(res.headers['x-request-id'], 'req-42');
  });

  it('x-response-time — число миллисекунд', async () => {
    const res = await app.inject({ method: 'GET', url: '/rooms' });
    assert.ok(Number.isFinite(Number(res.headers['x-response-time'])), String(res.headers['x-response-time']));
  });

  it('x-request-id есть и в ответе с ошибкой', async () => {
    const res = await app.inject({ method: 'GET', url: '/rooms/9', headers: { 'x-request-id': 'req-err' } });
    assert.equal(res.statusCode, 404);
    assert.equal(res.headers['x-request-id'], 'req-err');
  });
});

describe('журнал запросов', () => {
  it('успешные запросы: метод, url, статус (200 и 201), requestId', async () => {
    await app.inject({ method: 'GET', url: '/rooms', headers: { 'x-request-id': 'a' } });
    await app.inject({ method: 'POST', url: '/rooms', payload: { name: 'Бета' }, headers: { 'x-request-id': 'b' } });
    assert.deepEqual(
      log.map(({ method, url, statusCode, requestId }) => ({ method, url, statusCode, requestId })),
      [
        { method: 'GET', url: '/rooms', statusCode: 200, requestId: 'a' },
        { method: 'POST', url: '/rooms', statusCode: 201, requestId: 'b' },
      ],
    );
    assert.ok(log.every((e) => typeof e.ms === 'number' && e.ms >= 0));
  });

  it('ошибка тоже попадает в журнал со своим статусом, ответ при этом не ломается', async () => {
    const res = await app.inject({ method: 'GET', url: '/rooms/9' });
    assert.equal(res.json().message, 'Комната 9 не найдена');
    assert.equal(log.length, 1);
    assert.equal(log[0].statusCode, 404);
  });
});
