import Type, { type Static } from 'typebox';
import Value from 'typebox/value';

/**
 * Схема конфига — единственный источник правды: имена переменных, типы, диапазоны и значения
 * по умолчанию. Это обычный JSON Schema, из него же выводится TS-тип Config.
 */
export const ConfigSchema = Type.Object({
  NODE_ENV: Type.Enum(['development', 'test', 'production'], { default: 'development' }),
  HOST: Type.String({ minLength: 1, default: '0.0.0.0' }),
  PORT: Type.Integer({ minimum: 1, maximum: 65535, default: 3000 }),
  LOG_LEVEL: Type.Enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'], { default: 'info' }),
  TRUST_PROXY: Type.Boolean({ default: false }),
  DATABASE_DIR: Type.Optional(Type.String({ minLength: 1 })),
  JWT_SECRET: Type.Optional(Type.String({ minLength: 32 })),
});

export type Config = Readonly<Static<typeof ConfigSchema>>;

/** Все проблемы конфига разом — чтобы не чинить их по одной за запуск. */
export class ConfigError extends Error {
  constructor(readonly problems: string[]) {
    super(`Invalid configuration:\n${problems.map((p) => `  - ${p}`).join('\n')}`);
    this.name = 'ConfigError';
  }
}

/**
 * Конфиг из окружения (12-factor): берём только переменные из схемы, пустая строка = «не задано»,
 * затем значения по умолчанию → приведение строк к типам схемы → проверка. Ошибка — сразу при старте.
 */
export function loadConfig(env: Record<string, string | undefined> = process.env): Config {
  const raw: Record<string, unknown> = {};
  for (const key of Object.keys(ConfigSchema.properties)) {
    const value = env[key];
    if (value !== undefined && value !== '') raw[key] = value;
  }

  const value = Value.Convert(ConfigSchema, Value.Default(ConfigSchema, raw));
  // В сообщении — только имя переменной и правило, без значения: в конфиге бывают секреты.
  const problems = [...Value.Errors(ConfigSchema, value)].map((e) => `${e.instancePath.slice(1) || '(root)'}: ${e.message}`);

  // Правило, которое не выразить схемой одного поля: в проде секрет обязателен.
  if ((value as { NODE_ENV?: string }).NODE_ENV === 'production' && !(value as { JWT_SECRET?: string }).JWT_SECRET) {
    problems.push('JWT_SECRET: is required in production');
  }
  if (problems.length) throw new ConfigError(problems);

  return Object.freeze(value as Static<typeof ConfigSchema>);
}
