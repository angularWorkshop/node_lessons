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

/** Ошибка конфигурации: содержит ВСЕ найденные проблемы, а не только первую. */
export class ConfigError extends Error {
  constructor(public readonly issues: string[]) {
    super(`Invalid configuration:\n  - ${issues.join('\n  - ')}`);
    this.name = 'ConfigError';
  }
}

type Env = Record<string, string | undefined>;

/**
 * Читает конфигурацию из переменных окружения: значения по умолчанию и преобразование типов.
 * Проверки значений (кривой PORT, неизвестный LOG_LEVEL…) появятся в следующем упражнении.
 */
export function loadConfig(env: Env = process.env): Readonly<Config> {
  // Пустая строка = «не задано»: `PORT=` в .env не должен превращаться в порт 0.
  const get = (key: string): string | undefined => env[key]?.trim() || undefined;

  const corsOrigins = (get('CORS_ORIGINS') ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  return Object.freeze({
    nodeEnv: (get('NODE_ENV') ?? 'development') as NodeEnv,
    port: Number(get('PORT') ?? 3000),
    host: get('HOST') ?? '0.0.0.0',
    logLevel: (get('LOG_LEVEL') ?? 'info') as LogLevel,
    databaseUrl: get('DATABASE_URL'),
    corsOrigins: Object.freeze(corsOrigins) as string[],
  });
}
