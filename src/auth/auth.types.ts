import type { Role } from '../users/users.service.ts';

/** Секрет подписи. В теме 7 переедет в конфиг из переменных окружения. */
export const JWT_SECRET = 'dev-secret-change-me-0123456789';

/** Что лежит в access-токене. sub — стандартное имя поля «чей токен». */
export interface JwtPayload {
  sub: number;
  email: string;
  role: Role;
}

/** Что guard кладёт в request.user. */
export interface AuthUser {
  id: number;
  email: string;
  role: Role;
}
