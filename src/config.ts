import Type from 'typebox';

/**
 * TODO: опиши здесь все переменные окружения — имена, типы, диапазоны, значения по умолчанию.
 * Подсказка: Type.Enum([...], { default }), Type.Integer({ minimum, maximum, default }),
 * Type.Boolean({ default }), Type.Optional(Type.String({ minLength })).
 */
export const ConfigSchema = Type.Object({});

// TODO: когда схема готова, замени этот тип на Readonly<Static<typeof ConfigSchema>>.
export type Config = Readonly<{
  NODE_ENV: 'development' | 'test' | 'production';
  HOST: string;
  PORT: number;
  LOG_LEVEL: 'fatal' | 'error' | 'warn' | 'info' | 'debug' | 'trace' | 'silent';
  TRUST_PROXY: boolean;
  DATABASE_DIR?: string;
  JWT_SECRET?: string;
}>;

/** Все проблемы конфига разом — чтобы не чинить их по одной за запуск. */
export class ConfigError extends Error {
  constructor(readonly problems: string[]) {
    super(`Invalid configuration:\n${problems.map((p) => `  - ${p}`).join('\n')}`);
    this.name = 'ConfigError';
  }
}

/**
 * Конфиг «по-старому», руками: каждая переменная разбирается отдельно и ничего не проверяется.
 * PORT=abc превратится в NaN, LOG_LEVEL=verbose уйдёт в pino, а секрет в проде можно забыть.
 *
 * TODO: перепиши на ConfigSchema — Value.Default → Value.Convert → Value.Errors (из 'typebox/value').
 */
export function loadConfig(env: Record<string, string | undefined> = process.env): Config {
  return {
    NODE_ENV: (env.NODE_ENV as Config['NODE_ENV']) ?? 'development',
    HOST: env.HOST ?? '0.0.0.0',
    PORT: Number(env.PORT ?? 3000),
    LOG_LEVEL: (env.LOG_LEVEL as Config['LOG_LEVEL']) ?? 'info',
    TRUST_PROXY: env.TRUST_PROXY === 'true',
    DATABASE_DIR: env.DATABASE_DIR,
    JWT_SECRET: env.JWT_SECRET,
  };
}
