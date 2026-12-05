import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsDate, IsEmail, IsInt, IsOptional, IsString, Length, Min } from 'class-validator';
import { IsAfter } from './is-after.validator.ts';

export class CreateBookingDto {
  @IsInt()
  @Min(1)
  roomId: number;

  @IsString()
  @Length(1, 200)
  title: string;

  @Type(() => Date)
  @IsDate()
  startsAt: Date;

  @Type(() => Date)
  @IsDate()
  @IsAfter('startsAt')
  endsAt: Date;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @IsEmail({}, { each: true })
  attendees?: string[];
}
