import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { UsersService } from '../users/users.service.ts';

@Injectable()
export class AuthService {
  constructor(
    private readonly users: UsersService,
    private readonly jwt: JwtService,
  ) {}

  /**
   * TODO:
   *  1. найти пользователя: this.users.findByEmail(email)
   *  2. проверить пароль: await this.users.verifyPassword(user, password)
   *  3. нет пользователя ИЛИ пароль не тот → UnauthorizedException('Неверный email или пароль')
   *     (один и тот же ответ — не подсказываем, какие email зарегистрированы)
   *  4. вернуть { accessToken: await this.jwt.signAsync({ sub: user.id, email: user.email, role: user.role }) }
   */
  async login(email: string, password: string): Promise<{ accessToken: string }> {
    void this.users;
    void this.jwt;
    throw new Error(`TODO: login(${email}, ${password.length} символов)`);
  }
}
