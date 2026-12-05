import { Injectable, type PipeTransform } from '@nestjs/common';

export interface DayRange {
  day: string;
  from: Date;
  to: Date;
}

/**
 * TODO: '2026-12-07' → { day: '2026-12-07', from: 2026-12-07T00:00:00.000Z, to: 2026-12-08T00:00:00.000Z }
 *  - не строка или не формат YYYY-MM-DD (регулярка /^\d{4}-\d{2}-\d{2}$/) → BadRequestException
 *  - несуществующая дата ('2026-13-01', '2026-02-30') → BadRequestException
 *    (подсказка: new Date(`${value}T00:00:00.000Z`).toISOString().slice(0, 10) должен совпасть с value)
 */
@Injectable()
export class ParseDayPipe implements PipeTransform<unknown, DayRange> {
  transform(value: unknown): DayRange {
    const from = new Date(String(value));
    return { day: String(value), from, to: from };
  }
}
