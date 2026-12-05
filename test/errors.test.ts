import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { createApp } from '../src/app.factory.ts';
import { AppModule } from '../src/app.module.ts';

let app: NestFastifyApplication;
const originalError = console.error;
before(async () => {
  console.error = () => {}; // фильтр пишет неизвестные ошибки в лог — в тестах не шумим
  app = await createApp(AppModule);
});
after(async () => {
  console.error = originalError;
  await app.close();
});

describe('HttpException → единый формат', () => {
  it('404 из сервиса → { error: { code: NOT_FOUND, message } }', async () => {
    const res = await app.inject({ method: 'GET', url: '/rooms/99' });
    assert.equal(res.statusCode, 404);
    assert.deepEqual(res.json(), { error: { code: 'NOT_FOUND', message: 'Комната 99 не найдена' } });
  });

  it('ошибка ValidationPipe → 400 VALIDATION, details — список { field, message }', async () => {
    const res = await app.inject({ method: 'POST', url: '/rooms', payload: { name: '', capacity: 0, color: 'red' } });
    assert.equal(res.statusCode, 400);
    const { error } = res.json();
    assert.equal(error.code, 'VALIDATION');
    assert.equal(error.message, 'Некорректные данные');
    assert.ok(Array.isArray(error.details), 'details — массив');
    for (const d of error.details) {
      assert.deepEqual(Object.keys(d).sort(), ['field', 'message'], `элемент details: ${JSON.stringify(d)}`);
      assert.equal(typeof d.message, 'string');
    }
    const fields = [...new Set(error.details.map((d: { field: string }) => d.field))].sort();
    assert.deepEqual(fields, ['capacity', 'color', 'name']);
  });

  it('ошибка ParseIntPipe → 400 VALIDATION без details', async () => {
    const res = await app.inject({ method: 'GET', url: '/rooms/abc' });
    assert.equal(res.statusCode, 400);
    assert.equal(res.json().error.code, 'VALIDATION');
    assert.equal(res.json().error.details, undefined);
  });

  it('неизвестный маршрут → 404 в том же формате', async () => {
    const res = await app.inject({ method: 'GET', url: '/nope' });
    assert.equal(res.statusCode, 404);
    assert.equal(res.json().error.code, 'NOT_FOUND');
  });
});

describe('DomainError', () => {
  it('RoomNameTakenError → 409 ROOM_NAME_TAKEN', async () => {
    await app.inject({ method: 'POST', url: '/rooms', payload: { name: 'Альфа', capacity: 4 } });
    const res = await app.inject({ method: 'POST', url: '/rooms', payload: { name: 'Альфа', capacity: 6 } });
    assert.equal(res.statusCode, 409);
    assert.deepEqual(res.json(), { error: { code: 'ROOM_NAME_TAKEN', message: 'Комната «Альфа» уже есть' } });
  });
});

describe('неизвестная ошибка', () => {
  it('→ 500 INTERNAL, текст исходной ошибки не утекает клиенту', async () => {
    const res = await app.inject({ method: 'GET', url: '/boom' });
    assert.equal(res.statusCode, 500);
    assert.deepEqual(res.json(), { error: { code: 'INTERNAL', message: 'Внутренняя ошибка сервера' } });
    assert.ok(!res.body.includes('hunter2'));
  });
});
