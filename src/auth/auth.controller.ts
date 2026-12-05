import { Body, Controller, Get, HttpCode, Post } from '@nestjs/common';
import { AuthService } from './auth.service.ts';
import type { AuthUser } from './auth.types.ts';
import { CurrentUser } from './current-user.decorator.ts';
import { LoginDto } from './login.dto.ts';
import { Public } from './public.decorator.ts';

@Controller()
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Public()
  @Get('health')
  health() {
    return { status: 'ok' };
  }

  @Public()
  @Post('auth/login')
  @HttpCode(200)
  login(@Body() dto: LoginDto) {
    return this.auth.login(dto.email, dto.password);
  }

  @Get('auth/me')
  me(@CurrentUser() user: AuthUser) {
    return user;
  }
}
