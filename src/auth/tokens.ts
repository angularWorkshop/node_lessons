import { createHash, randomBytes } from 'node:crypto';
import { REFRESH_TOKEN_TTL_DAYS } from '../config.ts';
import type { Db } from '../db/db.ts';
import { refreshTokens } from '../db/schema.ts';

/** sha256 в hex. Для длинного случайного токена соль и scrypt не нужны — перебирать нечего. */
export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

/** Выдаёт refresh-токен: клиенту — сам токен, в базу — только его хэш. */
export async function issueRefreshToken(db: Db, userId: number): Promise<string> {
  const token = randomBytes(32).toString('base64url');
  const expiresAt = new Date(Date.now() + REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000);
  await db.insert(refreshTokens).values({ userId, tokenHash: hashToken(token), expiresAt });
  return token;
}
