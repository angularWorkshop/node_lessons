import { Module } from '@nestjs/common';
import { AuthModule } from './auth/auth.module.ts';
import { BookingsModule } from './bookings/bookings.module.ts';

@Module({
  imports: [AuthModule, BookingsModule],
  // TODO: сделай AuthGuard глобальным через DI:
  //   providers: [{ provide: APP_GUARD, useClass: AuthGuard }]   (APP_GUARD — из '@nestjs/core')
})
export class AppModule {}
