import { Controller, Get, UseGuards } from '@nestjs/common';
import { AuthGuard } from '../auth/auth.guard.ts';
import { Roles } from '../auth/roles.decorator.ts';
import { RolesGuard } from '../auth/roles.guard.ts';

@Controller('admin')
@UseGuards(AuthGuard, RolesGuard)
@Roles(['admin']) // для всего контроллера…
export class AdminController {
  @Get('stats')
  stats() {
    return { users: 3 };
  }

  @Get('ping')
  @Roles(['admin', 'user']) // …кроме этого метода
  ping() {
    return { pong: true };
  }
}
