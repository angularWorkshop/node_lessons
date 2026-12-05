import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import Fastify from 'fastify';
import fastifyJwt from '@fastify/jwt';
import { JwtError, signJwt, verifyJwt, type JwtFailure } from '../src/auth/jwt.ts';

const SECRET = 'test-secret-0123456789abcdef';
const NOW = Date.UTC(2026, 0, 1, 12, 0, 0); // фиксированное «сейчас», мс
const b64json = (part: string) => JSON.parse(Buffer.from(part, 'base64url').toString('utf8'));
const b64 = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url');

function assertFails(fn: () => unknown, reason: JwtFailure) {
  assert.throws(fn, (err: unknown) => err instanceof JwtError && err.reason === reason, `ожидалась JwtError ${reason}`);
}

describe('signJwt', () => {
  it('три части base64url, заголовок { alg: "HS256", typ: "JWT" }', () => {
    const token = signJwt({ sub: 1 }, SECRET, { expiresIn: 60, now: NOW });
    const parts = token.split('.');
    assert.equal(parts.length, 3);
    for (const p of parts) assert.match(p, /^[A-Za-z0-9_-]+$/, 'base64url без = + /');
    assert.deepEqual(b64json(parts[0]), { alg: 'HS256', typ: 'JWT' });
  });

  it('payload: поля + iat (секунды) + exp = iat + expiresIn', () => {
    const token = signJwt({ sub: 7, role: 'user' }, SECRET, { expiresIn: 900, now: NOW });
    assert.deepEqual(b64json(token.split('.')[1]), { sub: 7, role: 'user', iat: NOW / 1000, exp: NOW / 1000 + 900 });
  });

  it('подпись — HMAC-SHA256 от «header.payload»', () => {
    const [h, p, s] = signJwt({ sub: 1 }, SECRET, { expiresIn: 60, now: NOW }).split('.');
    assert.equal(s, createHmac('sha256', SECRET).update(`${h}.${p}`).digest('base64url'));
  });
});

describe('verifyJwt', () => {
  it('свой токен проверяется и возвращает payload', () => {
    const token = signJwt({ sub: 7, email: 'anna@example.com' }, SECRET, { expiresIn: 60, now: NOW });
    const payload = verifyJwt(token, SECRET, { now: NOW + 1000 });
    assert.equal(payload.sub, 7);
    assert.equal(payload.email, 'anna@example.com');
  });

  it('проверяет эталонный токен с jwt.io', () => {
    const token =
      'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIiwiaWF0IjoxNTE2MjM5MDIyfQ.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c';
    assert.deepEqual(verifyJwt(token, 'your-256-bit-secret'), { sub: '1234567890', name: 'John Doe', iat: 1516239022 });
  });

  it('подменённый payload (role: user → admin) → SIGNATURE', () => {
    const [h, , s] = signJwt({ sub: 7, role: 'user' }, SECRET, { expiresIn: 60, now: NOW }).split('.');
    const forged = `${h}.${b64({ sub: 7, role: 'admin', iat: NOW / 1000, exp: NOW / 1000 + 60 })}.${s}`;
    assertFails(() => verifyJwt(forged, SECRET, { now: NOW }), 'SIGNATURE');
  });

  it('чужой секрет → SIGNATURE', () => {
    const token = signJwt({ sub: 7 }, 'another-secret', { expiresIn: 60, now: NOW });
    assertFails(() => verifyJwt(token, SECRET, { now: NOW }), 'SIGNATURE');
  });

  it('exp: за секунду до — ок, ровно в exp и позже → EXPIRED', () => {
    const token = signJwt({ sub: 7 }, SECRET, { expiresIn: 60, now: NOW });
    assert.equal(verifyJwt(token, SECRET, { now: NOW + 59_000 }).sub, 7);
    assertFails(() => verifyJwt(token, SECRET, { now: NOW + 60_000 }), 'EXPIRED');
    assertFails(() => verifyJwt(token, SECRET, { now: NOW + 3_600_000 }), 'EXPIRED');
  });

  it('{ alg: "none" } без подписи → ALGORITHM', () => {
    const token = `${b64({ alg: 'none', typ: 'JWT' })}.${b64({ sub: 1, role: 'admin' })}.`;
    assertFails(() => verifyJwt(token, SECRET, { now: NOW }), 'ALGORITHM');
  });

  it('мусор → MALFORMED, а не TypeError/SyntaxError', () => {
    const [, p, s] = signJwt({ sub: 1 }, SECRET, { expiresIn: 60, now: NOW }).split('.');
    for (const bad of ['', 'abc', 'a.b', 'a.b.c.d', `bm90LWpzb24.${p}.${s}`]) {
      assertFails(() => verifyJwt(bad, SECRET, { now: NOW }), 'MALFORMED');
    }
  });

  it('совместимость: @fastify/jwt принимает наш токен, а мы — его', async () => {
    const app = Fastify();
    await app.register(fastifyJwt, { secret: SECRET });
    await app.ready();
    const ours = signJwt({ sub: 7, role: 'user' }, SECRET, { expiresIn: 60 });
    assert.equal(app.jwt.verify<{ sub: number }>(ours).sub, 7);
    const theirs = app.jwt.sign({ sub: 8, role: 'admin' }, { expiresIn: 60 });
    assert.equal(verifyJwt(theirs, SECRET).sub, 8);
    await app.close();
  });
});
