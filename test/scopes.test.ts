import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { Scope } from '@nestjs/common';
import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { createApp } from '../src/app.factory.ts';
import { AppModule } from '../src/app.module.ts';
import { RequestContext } from '../src/request-context.ts';

let app: NestFastifyApplication;
beforeEach(async () => {
  app = await createApp(AppModule);
});
afterEach(async () => {
  await app.close();
});

const whoami = async (headers: Record<string, string> = {}) =>
  (await app.inject({ method: 'GET', url: '/whoami', headers })).json();

describe('RequestContext (Scope.REQUEST)', () => {
  it('объявлен со scope: Scope.REQUEST', () => {
    assert.equal(Reflect.getMetadata('scope:options', RequestContext)?.scope, Scope.REQUEST);
  });

  it('requestId берётся из заголовка x-request-id', async () => {
    assert.equal((await whoami({ 'x-request-id': 'abc-123' })).requestId, 'abc-123');
  });

  it('без заголовка requestId генерируется и у двух запросов разный', async () => {
    const a = await whoami();
    const b = await whoami();
    assert.match(a.requestId, /^req-\d+$/);
    assert.notEqual(a.requestId, b.requestId);
  });

  it('на каждый запрос — новый экземпляр (instanceId растёт)', async () => {
    const a = await whoami();
    const b = await whoami();
    assert.ok(b.instanceId > a.instanceId);
  });

  it('app.resolve(RequestContext) даёт разные экземпляры, а app.get — ошибку', async () => {
    const x = await app.resolve(RequestContext);
    const y = await app.resolve(RequestContext);
    assert.notEqual(x, y);
    assert.throws(() => app.get(RequestContext));
  });
});

describe('RequestCounter (синглтон)', () => {
  it('count растёт от запроса к запросу: 1, 2, 3', async () => {
    const counts = [(await whoami()).count, (await whoami()).count, (await whoami()).count];
    assert.deepEqual(counts, [1, 2, 3]);
  });
});
