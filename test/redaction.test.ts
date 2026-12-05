import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../src/app.ts';
import { DEMO_TOKEN } from '../src/auth.ts';
import { createDb, type Db } from '../src/db.ts';

interface LogLine {
  level: number;
  msg?: string;
  requestId?: string;
  [key: string]: unknown;
}

// Сырой вывод логгера: секрет не должен встречаться в нём нигде, ни в каком поле.
let raw: string[];
let db: Db;
let app: FastifyInstance;

beforeEach(async () => {
  raw = [];
  db = await createDb();
  app = buildApp(db, { logger: { level: 'info', stream: { write: (chunk: string) => void raw.push(chunk) } } });
});

afterEach(async () => {
  await app.close();
  await db.$client.close();
});

const lines = (): LogLine[] => raw.map((s) => JSON.parse(s));
const output = () => raw.join('');
const find = (msg: string) => lines().find((l) => l.msg === msg);
const completed = (url: string) => lines().find((l) => l.msg === 'request completed' && l.url === url);
const PASSWORD = 'my-Secret-passw0rd';

describe('редактирование секретов в логах', () => {
  it('Authorization не попадает в лог: поле на месте, значение — [REDACTED]', async () => {
    const res = await app.inject({ url: '/me', headers: { authorization: `Bearer ${DEMO_TOKEN}` } });
    assert.equal(res.statusCode, 200);
    assert.equal(output().includes(DEMO_TOKEN), false, 'токен утёк в лог');
    const headers = completed('/me')?.headers as Record<string, unknown>;
    assert.equal(headers.authorization, '[REDACTED]');
  });

  it('Cookie и X-Api-Key тоже скрыты', async () => {
    await app.inject({ url: '/rooms', headers: { cookie: 'session=s3ss10n-value', 'x-api-key': 'key-9f8e7d' } });
    assert.equal(output().includes('s3ss10n-value'), false, 'cookie утекла');
    assert.equal(output().includes('key-9f8e7d'), false, 'api-key утёк');
    const headers = completed('/rooms')?.headers as Record<string, unknown>;
    assert.equal(headers.cookie, '[REDACTED]');
    assert.equal(headers['x-api-key'], '[REDACTED]');
  });

  it('неудачный вход: email в логе есть, пароля нет', async () => {
    const res = await app.inject({ method: 'POST', url: '/auth/login', payload: { email: 'eve@example.com', password: PASSWORD } });
    assert.equal(res.statusCode, 401);
    assert.equal(output().includes(PASSWORD), false, 'пароль утёк в лог');
    const body = find('login failed')?.body as Record<string, unknown>;
    assert.equal(body.email, 'eve@example.com');
    assert.equal(body.password, '[REDACTED]');
  });

  it('регистрация: пароль скрыт и в другом объекте (user.password)', async () => {
    const res = await app.inject({ method: 'POST', url: '/auth/register', payload: { email: 'bob@example.com', password: PASSWORD } });
    assert.equal(res.statusCode, 201);
    assert.equal(output().includes(PASSWORD), false, 'пароль утёк в лог');
    const user = find('user registered')?.user as Record<string, unknown>;
    assert.equal(user.email, 'bob@example.com');
  });

  it('полезные поля не тронуты: method, url, statusCode, user-agent', async () => {
    await app.inject({ url: '/me', headers: { authorization: 'Bearer wrong', 'user-agent': 'curl/8.5' } });
    const line = completed('/me');
    assert.ok(line);
    assert.equal(line.method, 'GET');
    assert.equal(line.statusCode, 401);
    assert.equal((line.headers as Record<string, unknown>)['user-agent'], 'curl/8.5');
  });
});
