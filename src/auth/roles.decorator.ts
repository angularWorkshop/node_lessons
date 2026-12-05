import type { Role } from '../users/users.service.ts';

// TODO: настоящий декоратор с метаданными:
//   export const Roles = Reflector.createDecorator<Role[]>();   (Reflector — из '@nestjs/core')
// Сейчас это заглушка: вешается, но ничего не запоминает.
export const Roles = (_roles: Role[]): ClassDecorator & MethodDecorator => () => {};
