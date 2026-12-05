import { randomBytes, scrypt, timingSafeEqual, type ScryptOptions } from 'node:crypto';

/**
 * Хеширование паролей — как в S6 (тема 27): scrypt со случайной солью,
 * строка `scrypt:N:r:p:соль-hex:хэш-hex` — параметры лежат рядом с хэшем.
 */
interface ScryptParams {
  N: number;
  r: number;
  p: number;
}

/** OWASP для продакшена: N = 2^17; учебные (тесты, WebContainer) — N = 2^10, хэш за миллисекунды. */
const PARAMS: ScryptParams = process.env.NODE_ENV === 'production' ? { N: 2 ** 17, r: 8, p: 1 } : { N: 2 ** 10, r: 8, p: 1 };
const SALT_BYTES = 16;
const KEY_BYTES = 32;

function scryptAsync(password: string, salt: Buffer, { N, r, p }: ScryptParams): Promise<Buffer> {
  const options: ScryptOptions = { N, r, p, maxmem: 256 * N * r };
  return new Promise((resolve, reject) => {
    scrypt(password, salt, KEY_BYTES, options, (err, key) => (err ? reject(err) : resolve(key)));
  });
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(SALT_BYTES);
  const hash = await scryptAsync(password, salt, PARAMS);
  return ['scrypt', PARAMS.N, PARAMS.r, PARAMS.p, salt.toString('hex'), hash.toString('hex')].join(':');
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const parts = stored.split(':');
  if (parts.length !== 6 || parts[0] !== 'scrypt') return false;
  const [N, r, p] = parts.slice(1, 4).map(Number);
  if (![N, r, p].every((n) => Number.isInteger(n) && n > 0)) return false;
  const salt = Buffer.from(parts[4], 'hex');
  const expected = Buffer.from(parts[5], 'hex');
  if (salt.length === 0 || expected.length !== KEY_BYTES) return false;
  return timingSafeEqual(await scryptAsync(password, salt, { N, r, p }), expected);
}

/** Хеш для «пользователя не существует»: сравниваем всё равно, чтобы время ответа не выдавало email. */
export const DUMMY_HASH = ['scrypt', PARAMS.N, PARAMS.r, PARAMS.p, '00'.repeat(SALT_BYTES), '00'.repeat(KEY_BYTES)].join(':');
