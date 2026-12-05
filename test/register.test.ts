import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../src/app.ts';
import { verifyPassword } from '../src/auth/password.ts';
import { createDb, type Db } from '../src/db/db.ts';
import { users } from '../src/db/schema.ts';

// На каждый тест — свежая PGlite в памяти: тесты не зависят друг от друга и от seed.
let db: Db;
let app: FastifyInstance;
beforeEach(async () => {
  db = await createDb();
  app = buildApp(db);
});
afterEach(async () => {
  await app.close();
  await db.$client.close();
});

const register = (payload: object) => app.inject({ method: 'POST', url: '/auth/register', payload });

describe('POST /auth/register', () => {
  it('201 и ровно { id, email, role: "user" } — без хэша пароля', async () => {
    const res = await register({ email: 'anna@example.com', password: 'anna-pass' });
    assert.equal(res.statusCode, 201);
    assert.deepEqual(res.json(), { id: 1, email: 'anna@example.com', role: 'user' });
    assert.ok(!res.body.includes('scrypt'), 'хэш не должен уходить клиенту');
  });

  it('в базе лежит scrypt-хэш, который проверяется паролем', async () => {
    await register({ email: 'anna@example.com', password: 'anna-pass' });
    const [row] = await db.select().from(users);
    assert.notEqual(row.passwordHash, 'anna-pass');
    assert.match(row.passwordHash, /^scrypt:/);
    assert.equal(await verifyPassword('anna-pass', row.passwordHash), true);
  });

  it('email приводится к нижнему регистру', async () => {
    const res = await register({ email: 'Anna@Example.COM', password: 'anna-pass' });
    assert.equal(res.json().email, 'anna@example.com');
  });

  it('занятый email → 409 EMAIL_TAKEN, в том числе в другом регистре', async () => {
    await register({ email: 'anna@example.com', password: 'anna-pass' });
    for (const email of ['anna@example.com', 'ANNA@example.com']) {
      const res = await register({ email, password: 'other-pass' });
      assert.equal(res.statusCode, 409);
      assert.equal(res.json().error.code, 'EMAIL_TAKEN');
    }
    assert.equal((await db.select().from(users)).length, 1);
  });

  it('две параллельные регистрации одного email: одна 201, другая 409 (не 500)', async () => {
    const codes = await Promise.all([
      register({ email: 'anna@example.com', password: 'anna-pass' }),
      register({ email: 'anna@example.com', password: 'anna-pass' }),
    ]).then((rs) => rs.map((r) => r.statusCode).sort());
    assert.deepEqual(codes, [201, 409]);
  });

  it('кривой email → 400 VALIDATION', async () => {
    const res = await register({ email: 'not-an-email', password: 'anna-pass' });
    assert.equal(res.statusCode, 400);
    assert.equal(res.json().error.code, 'VALIDATION');
  });

  it('пароль короче 8 символов → 400', async () => {
    const res = await register({ email: 'anna@example.com', password: 'short' });
    assert.equal(res.statusCode, 400);
    assert.equal(res.json().error.code, 'VALIDATION');
  });

  it('нельзя назначить себе роль: { role: "admin" } в теле → 400, пользователь не создан', async () => {
    const res = await register({ email: 'evil@example.com', password: 'evil-pass', role: 'admin' });
    assert.equal(res.statusCode, 400);
    assert.equal((await db.select().from(users)).length, 0);
  });

  it('без тела → 400', async () => {
    const res = await app.inject({ method: 'POST', url: '/auth/register' });
    assert.equal(res.statusCode, 400);
  });
});
