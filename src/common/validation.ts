import { BadRequestException, ParseIntPipe } from '@nestjs/common';
import type { ValidationError } from 'class-validator';

/** Элемент details ошибки валидации — формат всего курса (S2, S3, тема 42). */
export interface Detail {
  field: string;
  message: string;
}

/** 400 VALIDATION с готовым списком { field, message }; фильтр отдаёт его как details. */
export class ValidationFailedException extends BadRequestException {
  constructor(
    readonly details: Detail[],
    message = 'Некорректные данные запроса',
  ) {
    super(message);
  }
}

/** Дерево ValidationError → плоский список { field, message }; вложенные поля — через точку. */
export function toDetails(errors: ValidationError[], prefix = ''): Detail[] {
  return errors.flatMap((e) => {
    const field = prefix + e.property;
    const own = Object.values(e.constraints ?? {}).map((message) => ({ field, message }));
    return [...own, ...toDetails(e.children ?? [], `${field}.`)];
  });
}

/** exceptionFactory для ValidationPipe: вместо склеенных строк — объекты с именем поля. */
export const validationException = (errors: ValidationError[]) => new ValidationFailedException(toDetails(errors));

/** ParseIntPipe для :id с ошибкой в том же формате. */
export const ID_PIPE = new ParseIntPipe({
  exceptionFactory: () => new ValidationFailedException([{ field: 'id', message: 'must be an integer' }]),
});
