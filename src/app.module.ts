import { Controller, Get, Module, type DynamicModule } from '@nestjs/common';
import { APP_OPTIONS, type AppOptions } from './options.ts';

@Controller('health')
export class HealthController {
  @Get()
  check() {
    return { status: 'ok' };
  }
}

/**
 * Корневой модуль из настроек buildApp.
 *
 * TODO — всё по CONTRACT.md:
 *  1. DatabaseModule.forRoot({ dataDir }): PGlite ({ dataDir, extensions: { btree_gist } }) + миграции
 *     + Drizzle; закрыть базу в OnApplicationShutdown (topic-43).
 *  2. Единый формат ошибок: глобальный exception filter (APP_FILTER, topic-42). Он должен ловить и
 *     ошибки Fastify до обработчика (битый JSON приходит как ошибка со statusCode 400).
 *  3. Auth: JwtModule, POST /auth/register, POST /auth/login, GET /auth/me; админ из options.admin;
 *     глобальные AuthGuard + RolesGuard (APP_GUARD), @Public(), @Roles(), @CurrentUser() (topic-41).
 *  4. RoomsModule и BookingsModule: DTO на class-validator, keyset-пагинация, EXCLUDE + транзакция.
 */
@Module({})
export class AppModule {
  static forRoot(options: AppOptions): DynamicModule {
    return {
      module: AppModule,
      imports: [],
      controllers: [HealthController],
      providers: [{ provide: APP_OPTIONS, useValue: options }],
    };
  }
}
