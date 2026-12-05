import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { UsersService } from '../users/users.service.ts';
import type { JwtPayload } from './auth.types.ts';

@Injectable()
export class AuthService {
  constructor(
    private readonly users: UsersService,
    private readonly jwt: JwtService,
  ) {}

  async login(email: string, password: string): Promise<{ accessToken: string }> {
    const user = this.users.findByEmail(email);
    // Одинаковый ответ для «нет такого» и «не тот пароль» — не подсказываем, какие email есть.
    if (!user || !(await this.users.verifyPassword(user, password))) {
      throw new UnauthorizedException('Неверный email или пароль');
    }
    const payload: JwtPayload = { sub: user.id, email: user.email, role: user.role };
    return { accessToken: await this.jwt.signAsync(payload) };
  }
}
