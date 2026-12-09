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
 * Читает конфигурацию из переменных окружения: значения по умолчанию и преобразование типов.
 *
 * TODO: сейчас параметр env игнорируется, пустые строки попадают в конфиг как есть,
 * а CORS_ORIGINS режется без очистки.
 * Требования — в README.md:
 * - читать только из env (по умолчанию process.env);
 * - пустая строка = «не задано» → значение по умолчанию;
 * - PORT — число;
 * - CORS_ORIGINS — список через запятую, без пробелов и пустых элементов;
 * - вернуть замороженный объект (Object.freeze).
 * Сами значения пока не проверяй: ConfigError понадобится в следующем упражнении.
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
