import { createHmac, timingSafeEqual } from 'node:crypto';

export type JwtFailure = 'MALFORMED' | 'ALGORITHM' | 'SIGNATURE' | 'EXPIRED';

export class JwtError extends Error {
  constructor(
    readonly reason: JwtFailure,
    message: string,
  ) {
    super(message);
    this.name = 'JwtError';
  }
}

/** Стандартные поля, которые добавляет signJwt. */
export interface TimeClaims {
  iat: number;
  exp: number;
}

const HEADER = { alg: 'HS256', typ: 'JWT' };

const encode = (value: unknown): string => Buffer.from(JSON.stringify(value)).toString('base64url');
const sign = (data: string, secret: string): Buffer => createHmac('sha256', secret).update(data).digest();

/** header.payload.signature, каждая часть — base64url; подпись — HMAC-SHA256 от «header.payload». */
export function signJwt(
  payload: Record<string, unknown>,
  secret: string,
  { expiresIn, now = Date.now() }: { expiresIn: number; now?: number },
): string {
  const iat = Math.floor(now / 1000);
  const data = `${encode(HEADER)}.${encode({ ...payload, iat, exp: iat + expiresIn })}`;
  return `${data}.${sign(data, secret).toString('base64url')}`;
}

function decodeJson(part: string): Record<string, unknown> {
  try {
    const value: unknown = JSON.parse(Buffer.from(part, 'base64url').toString('utf8'));
    if (value && typeof value === 'object' && !Array.isArray(value)) return value as Record<string, unknown>;
  } catch {
    // ниже — общий ответ
  }
  throw new JwtError('MALFORMED', 'Токен повреждён');
}

/**
 * Порядок важен: формат → алгоритм из заголовка → подпись → и только потом содержимое (exp).
 * Пока подпись не проверена, payload — просто текст от клиента.
 */
export function verifyJwt<T extends object = Record<string, unknown>>(
  token: string,
  secret: string,
  { now = Date.now() }: { now?: number } = {},
): T & Partial<TimeClaims> {
  const parts = token.split('.');
  if (parts.length !== 3) throw new JwtError('MALFORMED', 'Токен повреждён');
  const [headerPart, payloadPart, signaturePart] = parts;

  const header = decodeJson(headerPart);
  // Алгоритм выбирает сервер, а не токен: иначе пройдёт { alg: "none" } без подписи.
  if (header.alg !== 'HS256') throw new JwtError('ALGORITHM', 'Неподдерживаемый алгоритм');

  const expected = sign(`${headerPart}.${payloadPart}`, secret);
  const actual = Buffer.from(signaturePart, 'base64url');
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) {
    throw new JwtError('SIGNATURE', 'Подпись не сходится');
  }

  const payload = decodeJson(payloadPart);
  if (typeof payload.exp === 'number' && Math.floor(now / 1000) >= payload.exp) {
    throw new JwtError('EXPIRED', 'Срок действия токена истёк');
  }
  return payload as T & Partial<TimeClaims>;
}
