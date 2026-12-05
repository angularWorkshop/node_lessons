import { createParamDecorator, SetMetadata, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Role } from '../db/schema.ts';

export interface AuthUser {
  id: number;
  role: Role;
}

export const IS_PUBLIC_KEY = 'isPublic';
/** Маршрут без токена: глобальный AuthGuard его пропускает. */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);

/** @Roles(['admin']) — RolesGuard пускает только эти роли. */
export const Roles = Reflector.createDecorator<Role[]>();

/** @CurrentUser() user: AuthUser — кого AuthGuard положил в request.user. */
export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext): AuthUser => context.switchToHttp().getRequest<{ user: AuthUser }>().user,
);
