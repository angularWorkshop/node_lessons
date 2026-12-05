import { Module } from '@nestjs/common';
import { AdminController } from './admin/admin.controller.ts';
import { AuthModule } from './auth/auth.module.ts';
import { RolesGuard } from './auth/roles.guard.ts';
import { RoomsController } from './rooms/rooms.controller.ts';

@Module({
  imports: [AuthModule],
  controllers: [RoomsController, AdminController],
  providers: [RolesGuard],
})
export class AppModule {}
