import { BadRequestException, Injectable, type PipeTransform } from '@nestjs/common';

export interface DayRange {
  day: string;
  from: Date;
  to: Date;
}

/** '2026-12-07' → { day, from: 2026-12-07T00:00Z, to: 2026-12-08T00:00Z } (сутки по UTC). */
@Injectable()
export class ParseDayPipe implements PipeTransform<unknown, DayRange> {
  transform(value: unknown): DayRange {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      throw new BadRequestException('date: ожидается формат YYYY-MM-DD');
    }
    const from = new Date(`${value}T00:00:00.000Z`);
    // new Date('2026-13-01') — Invalid Date, а '2026-02-30' JS «перекатит» в март: ловим оба случая.
    if (Number.isNaN(from.getTime()) || from.toISOString().slice(0, 10) !== value) {
      throw new BadRequestException(`date: такой даты нет — ${value}`);
    }
    return { day: value, from, to: new Date(from.getTime() + 24 * 60 * 60 * 1000) };
  }
}
