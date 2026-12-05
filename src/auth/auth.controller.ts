import { Body, Controller, Get, HttpCode, NotFoundException, Post, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { UsersService } from '../users/users.service.ts';
import { RegisterDto, LoginDto } from './auth.dto.ts';
import { CurrentUser, Public, type AuthUser } from './decorators.ts';
import { DUMMY_HASH, verifyPassword } from './password.ts';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly users: UsersService,
    private readonly jwt: JwtService,
  ) {}

  @Public()
  @Post('register')
  register(@Body() dto: RegisterDto) {
    return this.users.create(dto.email, dto.password);
  }

  @Public()
  @Post('login')
  @HttpCode(200)
  async login(@Body() dto: LoginDto) {
    const user = await this.users.findByEmail(dto.email);
    // Одинаковый ответ (и примерно одинаковое время) для «нет такого email» и «не тот пароль».
    const ok = await verifyPassword(dto.password, user?.passwordHash ?? DUMMY_HASH);
    if (!user || !ok) throw new UnauthorizedException('Неверный email или пароль');
    return { accessToken: await this.jwt.signAsync({ sub: user.id, role: user.role }) };
  }

  @ApiBearerAuth()
  @Get('me')
  async me(@CurrentUser() current: AuthUser) {
    const user = await this.users.findPublic(current.id);
    if (!user) throw new NotFoundException('Пользователь не найден');
    return user;
  }
}
