import type { Role } from '../db/schema.ts';

/** Что лежит в access-токене. sub — стандартное имя поля «чей токен». Как в S8. */
export interface JwtPayload {
  sub: number;
  email: string;
  role: Role;
}

/** Кто делает запрос — то, что хук аутентификации положит в request.user. */
export interface AuthUser {
  id: number;
  email: string;
  role: Role;
}

// Типы для @fastify/jwt: app.jwt.sign(payload) и request.user знают наши поля.
declare module '@fastify/jwt' {
  interface FastifyJWT {
    payload: JwtPayload;
    user: AuthUser;
  }
}
