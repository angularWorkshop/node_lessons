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
/** Откуда браузеру можно ходить в API. Список через запятую в CORS_ORIGINS. */
export const CORS_ORIGINS = (process.env.CORS_ORIGINS ?? 'http://localhost:5173').split(',').map((s) => s.trim());
/** Максимальный размер тела запроса, байт. У нас только небольшие JSON. */
export const BODY_LIMIT = 16 * 1024;
