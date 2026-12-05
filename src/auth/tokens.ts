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
 * Погасить предъявленный refresh-токен и вернуть id его владельца (новый токен выдаст маршрут).
 *  - Гасим ОДНИМ запросом: UPDATE … SET revoked_at = now() WHERE хэш совпал AND не отозван AND не истёк.
 *    «SELECT, проверить, UPDATE» пропустит два параллельных запроса с одним токеном.
 *  - Не погасился, а токен уже был отозван → его используют повторно (украли?) —
 *    отзываем все активные токены этого пользователя.
 */
export async function rotateRefreshToken(db: Db, token: string): Promise<number> {
  const tokenHash = hashToken(token);
  const now = new Date();
  const [rotated] = await db
    .update(refreshTokens)
    .set({ revokedAt: now })
    .where(and(eq(refreshTokens.tokenHash, tokenHash), isNull(refreshTokens.revokedAt), gt(refreshTokens.expiresAt, now)))
    .returning({ userId: refreshTokens.userId });
  if (rotated) return rotated.userId;

  const [known] = await db.select().from(refreshTokens).where(eq(refreshTokens.tokenHash, tokenHash));
  if (known?.revokedAt) {
    await db
      .update(refreshTokens)
      .set({ revokedAt: now })
      .where(and(eq(refreshTokens.userId, known.userId), isNull(refreshTokens.revokedAt)));
  }
  throw invalid();
}
