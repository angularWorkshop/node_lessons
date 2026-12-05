import { describe, it, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { Writable } from 'node:stream';
import { setTimeout as sleep } from 'node:timers/promises';
import Fastify, { type FastifyInstance } from 'fastify';
import { buildApp, type AppOptions } from '../src/app.ts';
import timingPlugin from '../src/plugins/timing.ts';

const SERVER_TIMING = /^total;dur=(\d+(?:\.\d+)?)$/;

let app: FastifyInstance | undefined;
afterEach(() => app?.close());

interface LogLine {
  level: number;
  msg: string;
  durationMs?: number;
  url?: string;
}

function capture() {
  const lines: LogLine[] = [];
  const stream = new Writable({
    write(chunk, _enc, done) {
      for (const line of String(chunk).split('\n')) if (line.trim()) lines.push(JSON.parse(line));
      done();
    },
  });
  return { lines, stream };
}

/** buildApp + маршрут /slow, который отвечает через 40 мс (в своём плагине — после timing). */
function appWithSlowRoute(options: AppOptions = {}) {
  const instance = buildApp(options);
  instance.register(async (child) => {
    child.get('/slow', async () => {
      await sleep(40);
      return { ok: true };
    });
  });
  app = instance;
  return instance;
}

describe('Server-Timing', () => {
  it('у обычного ответа есть заголовок server-timing: total;dur=<мс>', async () => {
    app = buildApp();
    const res = await app.inject({ method: 'GET', url: '/rooms' });
    assert.match(String(res.headers['server-timing']), SERVER_TIMING);
  });

  it('и у ответов с ошибкой: 404, 405, 400', async () => {
    const a = buildApp();
    app = a;
    for (const [method, url] of [['GET', '/nope'], ['DELETE', '/rooms'], ['GET', '/rooms/abc']] as const) {
      const res = await a.inject({ method, url });
      assert.match(String(res.headers['server-timing']), SERVER_TIMING, `${method} ${url}`);
    }
  });

  it('длительность честная: у /slow (40 мс) dur не меньше 35', async () => {
    const a = appWithSlowRoute();
    const res = await a.inject({ method: 'GET', url: '/slow' });
    const dur = Number(SERVER_TIMING.exec(String(res.headers['server-timing']))?.[1]);
    assert.ok(dur >= 35, `dur=${dur}`);
  });
});

describe('медленные запросы в логе', () => {
  it('дольше slowRequestMs — warn "slow request" с durationMs и url', async () => {
    const { lines, stream } = capture();
    const a = appWithSlowRoute({ slowRequestMs: 20, logger: { level: 'info', stream } });
    await a.inject({ method: 'GET', url: '/slow' });
    const slow = lines.find((l) => l.msg === 'slow request');
    assert.ok(slow, 'нет строки "slow request"');
    assert.equal(slow.level, 40);
    assert.ok((slow.durationMs ?? 0) >= 20);
    assert.equal(slow.url, '/slow');
  });

  it('быстрый запрос с порогом по умолчанию — без "slow request"', async () => {
    const { lines, stream } = capture();
    app = buildApp({ logger: { level: 'info', stream } });
    await app.inject({ method: 'GET', url: '/rooms' });
    assert.equal(lines.filter((l) => l.msg === 'slow request').length, 0);
  });
});

describe('плагин timing', () => {
  it('fp с именем timing, декорирует request.startTime', async () => {
    const bare = Fastify();
    app = bare;
    bare.register(timingPlugin, {});
    let startTime: unknown;
    bare.register(async (child) => {
      child.get('/x', async (request) => {
        startTime = request.startTime;
        return 'ok';
      });
    });
    await bare.inject({ method: 'GET', url: '/x' });
    assert.equal(bare.hasPlugin('timing'), true);
    assert.equal(bare.hasRequestDecorator('startTime'), true);
    assert.equal(typeof startTime, 'number');
    assert.ok((startTime as number) > 0);
  });
});
