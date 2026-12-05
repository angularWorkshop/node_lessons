import { createHash, randomBytes } from 'node:crypto';
import { REFRESH_TOKEN_TTL_DAYS } from '../config.ts';
import type { Db } from '../db/db.ts';
import { refreshTokens } from '../db/schema.ts';

/** sha256 в hex. Для длинного случайного токена соль и scrypt не нужны — перебирать нечего. */
export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

/**
 * TODO: выдать refresh-токен пользователю.
 *  - сам токен — 32 случайных байта в base64url (randomBytes);
 *  - в refresh_tokens пишем ТОЛЬКО hashToken(token) и expiresAt = сейчас + REFRESH_TOKEN_TTL_DAYS дней;
 *  - возвращаем сам токен — он уходит клиенту один раз.
 */
export async function issueRefreshToken(db: Db, userId: number): Promise<string> {
  throw new Error('TODO: issueRefreshToken');
}
