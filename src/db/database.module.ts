import { Global, Inject, Module, type DynamicModule, type OnApplicationShutdown } from '@nestjs/common';
import { createDb, DB, type Db } from './db.ts';

export interface DatabaseOptions {
  /** Папка для файлов PGlite. Не задана — база в памяти. */
  dataDir?: string;
}

@Global()
@Module({})
export class DatabaseModule implements OnApplicationShutdown {
  constructor(@Inject(DB) private readonly db: Db) {}

  static forRoot(options: DatabaseOptions = {}): DynamicModule {
    return {
      module: DatabaseModule,
      global: true,
      providers: [{ provide: DB, useFactory: () => createDb(options.dataDir) }],
      exports: [DB],
    };
  }

  /** app.close() → закрываем PGlite: сбрасываем данные на диск и освобождаем WASM. */
  async onApplicationShutdown(): Promise<void> {
    await this.db.$client.close();
  }
}
