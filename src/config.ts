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

function oneOf<T extends string>(
  env: Env,
  key: string,
  allowed: readonly T[],
  fallback: T,
  issues: string[],
): T {
  const raw = env[key];
  if (raw === undefined || raw === '') return fallback;
  if ((allowed as readonly string[]).includes(raw)) return raw as T;
  issues.push(`${key}: expected one of ${allowed.join(', ')}, got "${raw}"`);
  return fallback;
}

/**
 * Читает и проверяет конфигурацию из переменных окружения.
 * Не трогает process.env, если env передан явно — так функцию легко тестировать.
 * Возвращает замороженный объект: конфиг читают, но не меняют на лету.
 */
export function loadConfig(env: Env = process.env): Readonly<Config> {
  const issues: string[] = [];

  const nodeEnv = oneOf(env, 'NODE_ENV', NODE_ENVS, 'development', issues);
  const logLevel = oneOf(env, 'LOG_LEVEL', LOG_LEVELS, 'info', issues);

  let port = 3000;
  const rawPort = env.PORT;
  if (rawPort !== undefined && rawPort !== '') {
    const parsed = Number(rawPort);
    if (!/^\d+$/.test(rawPort.trim()) || !Number.isInteger(parsed) || parsed < 1 || parsed > 65535) {
      issues.push(`PORT: expected an integer between 1 and 65535, got "${rawPort}"`);
    } else {
      port = parsed;
    }
  }

  const host = env.HOST?.trim() || '0.0.0.0';

  const databaseUrl = env.DATABASE_URL?.trim() || undefined;
  if (nodeEnv === 'production' && !databaseUrl) {
    issues.push('DATABASE_URL: required when NODE_ENV=production');
  }

  const corsOrigins = (env.CORS_ORIGINS ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  if (issues.length > 0) throw new ConfigError(issues);

  return Object.freeze({ nodeEnv, port, host, logLevel, databaseUrl, corsOrigins: Object.freeze(corsOrigins) as string[] });
}
