/** Настройки приложения из buildApp(options) — провайдер APP_OPTIONS. */
export interface AppOptions {
  /** Папка PGlite; не задана — база в памяти. */
  dataDir?: string;
  /** Секрет подписи токенов. */
  jwtSecret?: string;
  /** Админ, который создаётся при старте, если его ещё нет. */
  admin?: { email: string; password: string };
  logger?: boolean;
}

export const APP_OPTIONS = Symbol('APP_OPTIONS');
export const DEV_SECRET = 'dev-secret-change-me-0123456789';
