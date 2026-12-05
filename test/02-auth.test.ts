import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { ADMIN, Api, assertError, assertValidation, startApp, uniq } from './helpers.ts';

let api: Api;
before(async () => {
  api = await startApp();
});
after(async () => {
  await api.close();
});

describe('регистрация', () => {
  it('POST /auth/register → 201 User: только id, email, role="user", email в нижнем регистре', async () => {
    const tag = uniq();
    const res = await api.post('/auth/register', { email: `Anna-${tag}@Example.COM`, password: 'password-123' });
    assert.equal(res.statusCode, 201, res.body);
    const user = res.json();
    assert.deepEqual(Object.keys(user).sort(), ['email', 'id', 'role']);
    assert.equal(typeof user.id, 'number');
    assert.equal(user.email, `anna-${tag}@example.com`);
    assert.equal(user.role, 'user');
  });

  it('занятый email (без учёта регистра) → 409 CONFLICT', async () => {
    const email = `boris-${uniq()}@example.com`;
    assert.equal((await api.post('/auth/register', { email, password: 'password-123' })).statusCode, 201);
    assertError(await api.post('/auth/register', { email: email.toUpperCase(), password: 'password-456' }), 409, 'CONFLICT');
  });

  it('невалидный email, короткий пароль, лишнее поле → 400 с details', async () => {
    assertValidation(await api.post('/auth/register', { email: 'not-an-email', password: 'password-123' }));
    assertValidation(await api.post('/auth/register', { email: `c-${uniq()}@example.com`, password: 'short' }));
    assertValidation(await api.post('/auth/register', { email: `d-${uniq()}@example.com`, password: 'password-123', role: 'admin' }));
  });
});

describe('вход', () => {
  it('POST /auth/login → 200 { accessToken }, email без учёта регистра', async () => {
    const email = `vera-${uniq()}@example.com`;
    await api.post('/auth/register', { email, password: 'password-123' });
    const res = await api.post('/auth/login', { email: email.toUpperCase(), password: 'password-123' });
    assert.equal(res.statusCode, 200, res.body);
    assert.equal(typeof res.json().accessToken, 'string');
  });

  it('неверный пароль и неизвестный email → 401 с одинаковым message', async () => {
    const email = `gleb-${uniq()}@example.com`;
    await api.post('/auth/register', { email, password: 'password-123' });
    const wrongPassword = await api.post('/auth/login', { email, password: 'password-999' });
    const unknownEmail = await api.post('/auth/login', { email: `nobody-${uniq()}@example.com`, password: 'password-123' });
    assertError(wrongPassword, 401, 'UNAUTHORIZED');
    assertError(unknownEmail, 401, 'UNAUTHORIZED');
    assert.equal(wrongPassword.json().error.message, unknownEmail.json().error.message);
  });
});

describe('GET /auth/me', () => {
  it('с токеном → 200 User владельца токена', async () => {
    const user = await api.user('me');
    const res = await api.get('/auth/me', user.token);
    assert.equal(res.statusCode, 200, res.body);
    assert.deepEqual(res.json(), { id: user.id, email: user.email, role: 'user' });
  });

  it('админ из options.admin входит и получает role="admin"', async () => {
    const res = await api.get('/auth/me', await api.adminToken());
    assert.equal(res.statusCode, 200, res.body);
    assert.equal(res.json().email, ADMIN.email);
    assert.equal(res.json().role, 'admin');
  });

  it('без токена, с мусором и с подделанной подписью → 401 UNAUTHORIZED', async () => {
    const user = await api.user('forger');
    const [header, payload] = user.token.split('.');
    assertError(await api.get('/auth/me'), 401, 'UNAUTHORIZED');
    assertError(await api.get('/auth/me', 'garbage'), 401, 'UNAUTHORIZED');
    assertError(await api.get('/auth/me', `${header}.${payload}.AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA`), 401, 'UNAUTHORIZED');
  });
});
