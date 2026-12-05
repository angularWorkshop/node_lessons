import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { createApp } from '../src/app.factory.ts';
import { AppModule } from '../src/app.module.ts';

let app: NestFastifyApplication;
beforeEach(async () => {
  app = await createApp(AppModule);
});
afterEach(async () => {
  await app.close();
});

const post = (payload: object) => app.inject({ method: 'POST', url: '/rooms', payload });
const messages = (res: { json(): { message: unknown } }) => {
  const m = res.json().message;
  return (Array.isArray(m) ? m : [m]).join(' | ');
};

describe('корректное тело', () => {
  it('{ name, capacity } → 201', async () => {
    const res = await post({ name: 'Альфа', capacity: 6 });
    assert.equal(res.statusCode, 201);
    assert.deepEqual(res.json(), { id: 1, name: 'Альфа', capacity: 6 });
  });

  it('необязательный floor принимается', async () => {
    const res = await post({ name: 'Альфа', capacity: 6, floor: 3 });
    assert.equal(res.statusCode, 201);
    assert.equal(res.json().floor, 3);
  });
});

describe('ValidationPipe отвечает 400', () => {
  it('нет name → 400, в сообщениях упомянут name', async () => {
    const res = await post({ capacity: 6 });
    assert.equal(res.statusCode, 400);
    assert.match(messages(res), /name/);
  });

  it('name длиннее 100 символов → 400', async () => {
    const res = await post({ name: 'x'.repeat(101), capacity: 6 });
    assert.equal(res.statusCode, 400);
  });

  it('capacity = 0 → 400', async () => {
    const res = await post({ name: 'Альфа', capacity: 0 });
    assert.equal(res.statusCode, 400);
    assert.match(messages(res), /capacity/);
  });

  it('capacity строкой "5" → 400 (тип не подгоняется молча)', async () => {
    const res = await post({ name: 'Альфа', capacity: '5' });
    assert.equal(res.statusCode, 400);
  });

  it('лишнее поле → 400 «property isAdmin should not exist»', async () => {
    const res = await post({ name: 'Альфа', capacity: 6, isAdmin: true });
    assert.equal(res.statusCode, 400);
    assert.match(messages(res), /property isAdmin should not exist/);
  });

  it('отрицательный floor → 400', async () => {
    const res = await post({ name: 'Альфа', capacity: 6, floor: -1 });
    assert.equal(res.statusCode, 400);
  });
});
