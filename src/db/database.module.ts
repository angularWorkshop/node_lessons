import { Global, Inject, Module, type DynamicModule, type OnApplicationShutdown } from '@nestjs/common';
import { createDb, DB, type Db } from './db.ts';

/** Глобальный модуль базы (как в topic-43): DB доступен всем без imports. */
@Global()
@Module({})
export class DatabaseModule implements OnApplicationShutdown {
  constructor(@Inject(DB) private readonly db: Db) {}

  static forRoot(options: { dataDir?: string }): DynamicModule {
    return {
      module: DatabaseModule,
      providers: [{ provide: DB, useFactory: () => createDb(options.dataDir) }],
      exports: [DB],
    };
  }

  /** app.close() → закрываем PGlite: данные сбрасываются на диск. */
  async onApplicationShutdown(): Promise<void> {
    await this.db.$client.close();
  }
}
