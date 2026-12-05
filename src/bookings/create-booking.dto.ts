// TODO: правила для брони (импорты из 'class-validator', 'class-transformer' и './is-after.validator.ts'):
//   roomId    — целое ≥ 1
//   title     — строка 1..200
//   startsAt  — дата: в JSON приходит строкой → @Type(() => Date), потом @IsDate()
//   endsAt    — дата, как startsAt, и ещё @IsAfter('startsAt')
//   attendees — необязательный массив до 10 email: @IsArray(), @ArrayMaxSize(10), @IsEmail({}, { each: true })
export class CreateBookingDto {
  roomId: number;
  title: string;
  startsAt: Date;
  endsAt: Date;
  attendees?: string[];
}
