import { BadRequestException } from '@nestjs/common';
import type { ValidationError } from 'class-validator';

/**
 * Ошибка ValidationPipe с исходным деревом ValidationError от class-validator.
 * Встроенный ValidationPipe склеивает их в строки («name must be longer than…») — имя поля
 * из такой строки достаётся только угадыванием. Поэтому в app.factory.ts задан exceptionFactory:
 * он бросает это исключение, а фильтр сам строит details в формате курса [{ field, message }].
 */
export class ValidationFailedException extends BadRequestException {
  constructor(readonly errors: ValidationError[]) {
    super('Некорректные данные');
  }
}
