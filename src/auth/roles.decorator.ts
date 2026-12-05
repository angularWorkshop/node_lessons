import { Reflector } from '@nestjs/core';
import type { Role } from '../users/users.service.ts';

/** @Roles(['admin']) — какие роли пускать. Вешается на метод или на контроллер целиком. */
export const Roles = Reflector.createDecorator<Role[]>();
