import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { scryptSync } from 'node:crypto';
import { DEFAULT_PARAMS, DEV_PARAMS, hashPassword, verifyPassword } from '../src/auth/password.ts';

const FORMAT = /^scrypt:(\d+):(\d+):(\d+):([0-9a-f]{32}):([0-9a-f]{64})$/;

describe('hashPassword', () => {
  it('возвращает строку scrypt:N:r:p:соль:хэш (соль 16 байт, хэш 32 байта, hex)', async () => {
    const stored = await hashPassword('correct horse');
    assert.match(stored, FORMAT);
    const [, N, r, p] = stored.match(FORMAT)!;
    assert.deepEqual({ N: Number(N), r: Number(r), p: Number(p) }, DEFAULT_PARAMS);
  });

  it('один и тот же пароль дважды даёт разные строки — соль случайная', async () => {
    const a = await hashPassword('correct horse');
    const b = await hashPassword('correct horse');
    assert.notEqual(a, b);
    assert.notEqual(a.split(':')[4], b.split(':')[4]);
  });

  it('хэш — это настоящий scrypt(пароль, соль) с параметрами из строки', async () => {
    const stored = await hashPassword('correct horse');
    const [, N, r, p, salt, hash] = stored.match(FORMAT)!;
    const expected = scryptSync('correct horse', Buffer.from(salt, 'hex'), 32, { N: +N, r: +r, p: +p });
    assert.equal(hash, expected.toString('hex'));
  });

  it('пароля нет в строке ни в каком виде', async () => {
    const stored = await hashPassword('correct horse');
    assert.ok(!stored.includes('correct horse'));
    assert.ok(!stored.includes(Buffer.from('correct horse').toString('hex')));
  });

  it('записывает в строку переданные параметры', async () => {
    const stored = await hashPassword('pw', { N: 2 ** 11, r: 4, p: 2 });
    assert.match(stored, /^scrypt:2048:4:2:/);
  });
});

describe('verifyPassword', () => {
  it('верный пароль → true, неверный → false', async () => {
    const stored = await hashPassword('correct horse');
    assert.equal(await verifyPassword('correct horse', stored), true);
    assert.equal(await verifyPassword('Correct horse', stored), false);
    assert.equal(await verifyPassword('', stored), false);
  });

  it('берёт параметры из строки, а не из DEFAULT_PARAMS', async () => {
    const stored = await hashPassword('pw', { N: DEV_PARAMS.N * 2, r: 4, p: 1 });
    assert.equal(await verifyPassword('pw', stored), true);
  });

  it('проверяет и хэш, сделанный не нами (тот же формат)', async () => {
    const salt = Buffer.alloc(16, 7);
    const hash = scryptSync('s3cret', salt, 32, { N: 1024, r: 8, p: 1 });
    const stored = `scrypt:1024:8:1:${salt.toString('hex')}:${hash.toString('hex')}`;
    assert.equal(await verifyPassword('s3cret', stored), true);
    assert.equal(await verifyPassword('s3cret!', stored), false);
  });

  it('битая или чужая строка → false, а не исключение', async () => {
    const stored = await hashPassword('pw');
    const short = stored.slice(0, -2); // хэш на байт короче: timingSafeEqual бросил бы RangeError
    for (const bad of ['', '!', 'abc:def', short, stored.replace('scrypt', 'bcrypt'), 'scrypt:x:8:1:00:00']) {
      assert.equal(await verifyPassword('pw', bad), false, `строка ${JSON.stringify(bad)}`);
    }
  });
});
