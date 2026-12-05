/**
 * TODO: правила для переменных окружения (как конфиг-модуль из S1/S7, но декораторами).
 *
 *   JWT_SECRET         — строка, минимум 16 символов, обязательна
 *   PORT               — целое 1..65535, по умолчанию 3000
 *   BOOKING_MAX_HOURS  — целое 1..24, по умолчанию 4
 *
 * Всё из окружения приходит строками → для чисел @Type(() => Number) (из 'class-transformer').
 * Значения по умолчанию — инициализаторы полей.
 */
export class Env {
  JWT_SECRET: string;
  PORT: number = 3000;
  BOOKING_MAX_HOURS: number = 4;
}

/**
 * TODO: raw (process.env и .env) → проверенный Env.
 *   env = plainToInstance(Env, raw); errors = validateSync(env)  (из 'class-validator')
 *   есть ошибки → throw new Error(...) с именами переменных; иначе вернуть env.
 */
export function validateEnv(raw: Record<string, unknown>): Env {
  return raw as unknown as Env;
}
