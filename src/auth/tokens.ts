import { createHash, randomBytes } from 'node:crypto';
import { and, eq, gt, isNull } from 'drizzle-orm';
import { REFRESH_TOKEN_TTL_DAYS } from '../config.ts';
import type { Db } from '../db/db.ts';
import { refreshTokens } from '../db/schema.ts';
import { AppError } from '../errors.ts';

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

const invalid = () => new AppError(401, 'UNAUTHORIZED', 'Refresh-токен недействителен');

/**
 * TODO: погасить предъявленный refresh-токен и вернуть id его владельца (новый токен выдаст маршрут).
 *  - гасим ОДНИМ запросом: UPDATE … SET revokedAt = сейчас WHERE хэш совпал AND revokedAt IS NULL
 *    AND expiresAt > сейчас … RETURNING userId (and, eq, isNull, gt — уже импортированы);
 *  - погасился → вернуть userId;
 *  - не погасился, а токен с таким хэшем есть и уже отозван → повторное использование:
 *    отозвать ВСЕ активные токены этого пользователя;
 *  - во всех неуспешных случаях — throw invalid() (401).
 */
export async function rotateRefreshToken(db: Db, token: string): Promise<number> {
  throw new Error('TODO: rotateRefreshToken');
}
