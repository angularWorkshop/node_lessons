import { Controller, Get, Module, type DynamicModule } from '@nestjs/common';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { AuthController } from './auth/auth.controller.ts';
import { Public } from './auth/decorators.ts';
import { AuthGuard, RolesGuard } from './auth/guards.ts';
import { BookingsModule } from './bookings/bookings.ts';
import { AllExceptionsFilter } from './common/all-exceptions.filter.ts';
import { DatabaseModule } from './db/database.module.ts';
import { APP_OPTIONS, DEV_SECRET, type AppOptions } from './options.ts';
import { RoomsModule } from './rooms/rooms.ts';
import { UsersService } from './users/users.service.ts';

@Controller('health')
export class HealthController {
  @Public()
  @Get()
  check() {
    return { status: 'ok' };
  }
}

/** Корневой модуль собирается из настроек buildApp: база, секрет, админ. */
@Module({})
export class AppModule {
  static forRoot(options: AppOptions): DynamicModule {
    return {
      module: AppModule,
      imports: [
        DatabaseModule.forRoot({ dataDir: options.dataDir }),
        JwtModule.register({ global: true, secret: options.jwtSecret ?? DEV_SECRET, signOptions: { expiresIn: '15m' } }),
        RoomsModule,
        BookingsModule,
      ],
      controllers: [HealthController, AuthController],
      providers: [
        { provide: APP_OPTIONS, useValue: options },
        UsersService,
        // Порядок важен: сначала «кто ты» (401), потом «можно ли тебе» (403).
        { provide: APP_GUARD, useClass: AuthGuard },
        { provide: APP_GUARD, useClass: RolesGuard },
        { provide: APP_FILTER, useClass: AllExceptionsFilter },
      ],
    };
  }
}
