import { randomBytes, scrypt, timingSafeEqual, type ScryptOptions } from 'node:crypto';

export interface ScryptParams {
  /** Стоимость по CPU и памяти, степень двойки. Память ≈ 128 · N · r байт. */
  N: number;
  /** Размер блока. */
  r: number;
  /** Параллельность. */
  p: number;
}

/** Рекомендация OWASP для продакшена: N = 2^17, r = 8, p = 1 (≈128 МБ и ~0,3 с на хэш). */
export const PROD_PARAMS: ScryptParams = { N: 2 ** 17, r: 8, p: 1 };
/** Учебные параметры: в тестах и в браузерном WebContainer хэш считается за миллисекунды. */
export const DEV_PARAMS: ScryptParams = { N: 2 ** 10, r: 8, p: 1 };
export const DEFAULT_PARAMS: ScryptParams = process.env.NODE_ENV === 'production' ? PROD_PARAMS : DEV_PARAMS;

const SALT_BYTES = 16;
const KEY_BYTES = 32;

function scryptAsync(password: string, salt: Buffer, { N, r, p }: ScryptParams): Promise<Buffer> {
  // maxmem по умолчанию 32 МБ — для N = 2^17 не хватит, поэтому даём запас.
  const options: ScryptOptions = { N, r, p, maxmem: 256 * N * r };
  return new Promise((resolve, reject) => {
    scrypt(password, salt, KEY_BYTES, options, (err, key) => (err ? reject(err) : resolve(key)));
  });
}

/** Формат строки: scrypt:N:r:p:соль-hex:хэш-hex. Параметры лежат рядом с хэшем. */
export async function hashPassword(password: string, params: ScryptParams = DEFAULT_PARAMS): Promise<string> {
  const salt = randomBytes(SALT_BYTES);
  const hash = await scryptAsync(password, salt, params);
  return ['scrypt', params.N, params.r, params.p, salt.toString('hex'), hash.toString('hex')].join(':');
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const parts = stored.split(':');
  if (parts.length !== 6 || parts[0] !== 'scrypt') return false;
  const [N, r, p] = parts.slice(1, 4).map(Number);
  if (![N, r, p].every((n) => Number.isInteger(n) && n > 0)) return false;
  const salt = Buffer.from(parts[4], 'hex');
  const expected = Buffer.from(parts[5], 'hex');
  if (salt.length === 0 || expected.length !== KEY_BYTES) return false;

  const actual = await scryptAsync(password, salt, { N, r, p });
  // timingSafeEqual сравнивает за одинаковое время, но падает на буферах разной длины —
  // длину мы проверили выше.
  return timingSafeEqual(actual, expected);
}
