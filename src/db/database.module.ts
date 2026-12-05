import { Module, type DynamicModule } from '@nestjs/common';

export interface DatabaseOptions {
  /** Папка для файлов PGlite. Не задана — база в памяти. */
  dataDir?: string;
}

/**
 * TODO: динамический глобальный модуль базы данных.
 *
 * 1. static forRoot(options) возвращает DynamicModule:
 *      { module: DatabaseModule, global: true,
 *        providers: [{ provide: DB, useFactory: () => createDb(options.dataDir) }],
 *        exports: [DB] }
 *    (DB и createDb — из './db.ts')
 * 2. Класс помечен @Global() — DB доступен всем модулям без imports.
 * 3. implements OnApplicationShutdown: внедри DB (@Inject(DB) private readonly db: Db)
 *    и в onApplicationShutdown() закрой клиент: await this.db.$client.close()
 */
@Module({})
export class DatabaseModule {
  static forRoot(options: DatabaseOptions = {}): DynamicModule {
    void options;
    return { module: DatabaseModule };
  }
}
