/**
 * Настройки аутентификации. В S7 переедут в конфиг из переменных окружения;
 * пока секрет по умолчанию — только для разработки.
 */
export const JWT_SECRET = process.env.JWT_SECRET ?? 'dev-secret-change-me-0123456789';
/** Access-токен живёт недолго: его нельзя отозвать. */
export const ACCESS_TOKEN_TTL = '15m';
/** Refresh-токен живёт долго, но лежит в базе — его можно отозвать. */
export const REFRESH_TOKEN_TTL_DAYS = 30;
/** Попыток входа с одного IP за окно. Больше — 429. */
export const LOGIN_RATE_LIMIT = { max: 5, timeWindow: 60_000 };
