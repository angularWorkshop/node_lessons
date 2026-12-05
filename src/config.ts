export const NODE_ENVS = ['development', 'test', 'production'] as const;
export const LOG_LEVELS = ['debug', 'info', 'warn', 'error'] as const;

export type NodeEnv = (typeof NODE_ENVS)[number];
export type LogLevel = (typeof LOG_LEVELS)[number];

export interface Config {
  nodeEnv: NodeEnv;
  port: number;
  host: string;
  logLevel: LogLevel;
  databaseUrl: string | undefined;
  corsOrigins: string[];
}

/** Ошибка конфигурации: должна содержать ВСЕ найденные проблемы, а не только первую. */
export class ConfigError extends Error {
  constructor(public readonly issues: string[]) {
    super(`Invalid configuration:\n  - ${issues.join('\n  - ')}`);
    this.name = 'ConfigError';
  }
}

type Env = Record<string, string | undefined>;

/**
 * Читает и проверяет конфигурацию из переменных окружения.
 *
 * TODO: сейчас функция верит окружению на слово: Number('abc') превращается в NaN,
 * опечатка в LOG_LEVEL проходит молча, а параметр env вообще игнорируется.
 * Требования — в README.md:
 * - читать только из env (по умолчанию process.env);
 * - пустая строка = «не задано» → значение по умолчанию;
 * - PORT — целое 1..65535; NODE_ENV и LOG_LEVEL — только из списков выше;
 * - DATABASE_URL обязателен при NODE_ENV=production;
 * - CORS_ORIGINS — список через запятую, без пробелов и пустых элементов;
 * - все проблемы собрать и бросить одной ConfigError (в каждой строке issues — имя переменной);
 * - вернуть замороженный объект (Object.freeze).
 */
export function loadConfig(env: Env = process.env): Readonly<Config> {
  void env;
  return {
    nodeEnv: (process.env.NODE_ENV as NodeEnv) ?? 'development',
    port: Number(process.env.PORT ?? 3000),
    host: process.env.HOST ?? '0.0.0.0',
    logLevel: (process.env.LOG_LEVEL as LogLevel) ?? 'info',
    databaseUrl: process.env.DATABASE_URL,
    corsOrigins: (process.env.CORS_ORIGINS ?? '').split(','),
  };
}
