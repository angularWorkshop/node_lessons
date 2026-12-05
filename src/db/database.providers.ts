import type { Provider } from '@nestjs/common';
import { APP_CONFIG, type AppConfig } from '../config.ts';
import { createDb, DB } from './db.ts';

export const databaseProviders: Provider[] = [
  {
    provide: DB,
    inject: [APP_CONFIG],
    useFactory: async (config: AppConfig) => {
      const db = await createDb();
      for (const room of config.seedRooms) {
        await db.query('INSERT INTO rooms (name, capacity) VALUES ($1, $2)', [room.name, room.capacity]);
      }
      return db;
    },
  },
];
