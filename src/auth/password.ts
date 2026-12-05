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

/**
 * TODO: соль (randomBytes(SALT_BYTES)) → scryptAsync → строка формата
 *   scrypt:N:r:p:соль-hex:хэш-hex
 * Параметры берутся из аргумента params и записываются в строку.
 */
export async function hashPassword(password: string, params: ScryptParams = DEFAULT_PARAMS): Promise<string> {
  throw new Error('TODO: hashPassword');
}

/**
 * TODO: разобрать строку, посчитать scrypt с ЕЁ солью и ЕЁ параметрами, сравнить через timingSafeEqual.
 * Неверный пароль и битая строка → false (не исключение).
 */
export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  throw new Error('TODO: verifyPassword');
}
