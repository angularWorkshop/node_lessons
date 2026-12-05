import { Module } from '@nestjs/common';

export interface AppConfig {
  /** Комнаты, которые создаются при старте приложения. */
  seedRooms: { name: string; capacity: number }[];
}

export const APP_CONFIG = Symbol('APP_CONFIG');

export const defaultConfig: AppConfig = {
  seedRooms: [
    { name: 'Альфа', capacity: 4 },
    { name: 'Бета', capacity: 8 },
    { name: 'Гамма', capacity: 12 },
  ],
};

/** Модуль конфигурации: отдаёт APP_CONFIG всем, кто его импортирует. */
@Module({
  providers: [{ provide: APP_CONFIG, useValue: defaultConfig }],
  exports: [APP_CONFIG],
})
export class ConfigModule {}
