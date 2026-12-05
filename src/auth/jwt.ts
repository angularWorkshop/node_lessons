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

/**
 * TODO: header.payload.signature, каждая часть — JSON в base64url (Buffer#toString('base64url')).
 *  - header: { alg: 'HS256', typ: 'JWT' }
 *  - payload: { ...payload, iat, exp }, iat — секунды от now, exp = iat + expiresIn
 *  - signature: HMAC-SHA256 (createHmac) от строки `${header}.${payload}` с секретом
 */
export function signJwt(
  payload: Record<string, unknown>,
  secret: string,
  { expiresIn, now = Date.now() }: { expiresIn: number; now?: number },
): string {
  throw new Error('TODO: signJwt');
}

/**
 * TODO: проверить токен и вернуть payload. Ошибки — только JwtError с причиной:
 *  - не три части, не JSON → MALFORMED
 *  - header.alg не 'HS256' → ALGORITHM
 *  - подпись не совпала (timingSafeEqual, длины сравни заранее) → SIGNATURE
 *  - now (в секундах) >= exp → EXPIRED
 */
export function verifyJwt<T extends object = Record<string, unknown>>(
  token: string,
  secret: string,
  { now = Date.now() }: { now?: number } = {},
): T & Partial<TimeClaims> {
  throw new Error('TODO: verifyJwt');
}
