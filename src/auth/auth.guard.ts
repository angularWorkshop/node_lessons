import { Injectable, type CanActivate, type ExecutionContext } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private readonly jwt: JwtService) {}

  /**
   * TODO:
   *  1. request = context.switchToHttp().getRequest()
   *  2. заголовок Authorization: "Bearer <token>"; другой тип или нет токена → UnauthorizedException
   *  3. payload = await this.jwt.verifyAsync(token) — бросит на подделке и просрочке → UnauthorizedException
   *  4. request.user = { id: payload.sub, email: payload.email, role: payload.role }; вернуть true
   */
  async canActivate(_context: ExecutionContext): Promise<boolean> {
    void this.jwt;
    return true; // TODO: сейчас пускает всех
  }
}
