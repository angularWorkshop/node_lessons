import { plainToInstance, Type } from 'class-transformer';
import { IsInt, IsString, Max, Min, MinLength, validateSync } from 'class-validator';

/** Переменные окружения приложения: правила и значения по умолчанию. */
export class Env {
  @IsString()
  @MinLength(16)
  JWT_SECRET: string;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(65535)
  PORT: number = 3000;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(24)
  BOOKING_MAX_HOURS: number = 4;
}

/** Для ConfigModule.forRoot({ validate }): сырые строки из окружения → проверенный Env или ошибка. */
export function validateEnv(raw: Record<string, unknown>): Env {
  const env = plainToInstance(Env, raw);
  const errors = validateSync(env, { whitelist: false });
  if (errors.length) {
    const details = errors.map((e) => `${e.property}: ${Object.values(e.constraints ?? {}).join(', ')}`);
    throw new Error(`Некорректное окружение:\n  ${details.join('\n  ')}`);
  }
  return env;
}
