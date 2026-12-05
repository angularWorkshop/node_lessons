import { Injectable, type CanActivate, type ExecutionContext } from '@nestjs/common';

/**
 * TODO:
 *  1. внедри Reflector (из '@nestjs/core') через конструктор
 *  2. roles = reflector.getAllAndOverride(Roles, [context.getHandler(), context.getClass()])
 *     — метод перекрывает класс
 *  3. ролей нет → true (маршрут для любого вошедшего)
 *  4. request.user (его положил AuthGuard) не в списке ролей → ForbiddenException (403)
 */
@Injectable()
export class RolesGuard implements CanActivate {
  canActivate(_context: ExecutionContext): boolean {
    return true; // TODO: сейчас пускает всех
  }
}
