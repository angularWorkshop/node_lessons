import type { Provider } from '@nestjs/common';

// TODO: фабричный провайдер соединения с БД.
//   provide:    DB (из ./db.ts)
//   inject:     [APP_CONFIG] — Nest передаст конфиг первым аргументом фабрики
//   useFactory: async (config: AppConfig) => {
//     создать БД через createDb(), вставить config.seedRooms в rooms (INSERT с параметрами $1, $2),
//     вернуть db
//   }
export const databaseProviders: Provider[] = [];
