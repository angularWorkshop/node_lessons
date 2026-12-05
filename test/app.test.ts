import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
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

describe('HealthController', () => {
  it('GET /health → 200 { status: "ok" }', async () => {
    const res = await app.inject({ method: 'GET', url: '/health' });
    assert.equal(res.statusCode, 200);
    assert.deepEqual(res.json(), { status: 'ok' });
  });

  it('POST /health → 404: маршрут объявлен только для GET', async () => {
    const res = await app.inject({ method: 'POST', url: '/health' });
    assert.equal(res.statusCode, 404);
  });
});

describe('HelloController', () => {
  it('GET /hello без имени → «Привет, гость!»', async () => {
    const res = await app.inject({ method: 'GET', url: '/hello' });
    assert.equal(res.statusCode, 200);
    assert.deepEqual(res.json(), { message: 'Привет, гость!' });
  });

  it('GET /hello?name=Макс → имя из query-параметра', async () => {
    const res = await app.inject({ method: 'GET', url: '/hello', query: { name: 'Макс' } });
    assert.equal(res.statusCode, 200);
    assert.deepEqual(res.json(), { message: 'Привет, Макс!' });
  });

  it('GET /hello/Анна → имя из параметра пути', async () => {
    const res = await app.inject({ method: 'GET', url: `/hello/${encodeURIComponent('Анна')}` });
    assert.equal(res.statusCode, 200);
    assert.deepEqual(res.json(), { message: 'Привет, Анна!' });
  });
});
