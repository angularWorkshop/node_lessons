import { createHmac, timingSafeEqual } from 'node:crypto';
import type { Role } from '../db/schema.ts';

/** HS256 руками на node:crypto, как в S6 (topic-28). */
export interface JwtPayload {
  sub: number;
  role: Role;
  iat: number;
  exp: number;
}

const b64 = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
const HEADER = b64({ alg: 'HS256', typ: 'JWT' });

export function signToken(payload: { sub: number; role: Role }, secret: string, ttlSeconds = 15 * 60): string {
  const now = Math.floor(Date.now() / 1000);
  const body = `${HEADER}.${b64({ ...payload, iat: now, exp: now + ttlSeconds })}`;
  return `${body}.${createHmac('sha256', secret).update(body).digest('base64url')}`;
}

/** Проверяет подпись и срок. Любая проблема → null (а не исключение с подробностями). */
export function verifyToken(token: string, secret: string): JwtPayload | null {
  const parts = token.split('.');
  if (parts.length !== 3 || parts[0] !== HEADER) return null;
  const expected = createHmac('sha256', secret).update(`${parts[0]}.${parts[1]}`).digest();
  const actual = Buffer.from(parts[2]!, 'base64url');
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return null;
  try {
    const payload = JSON.parse(Buffer.from(parts[1]!, 'base64url').toString('utf8')) as JwtPayload;
    if (!Number.isInteger(payload.sub) || typeof payload.exp !== 'number') return null;
    if (payload.exp <= Math.floor(Date.now() / 1000)) return null;
    return payload;
  } catch {
    return null;
  }
}
