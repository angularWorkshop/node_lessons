import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsDate, IsInt, IsOptional, IsString, Length, Min } from 'class-validator';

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
  endsAt: Date;

  // Email здесь специально не проверяется: пусть проверит CHECK в базе — увидим откат транзакции.
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @IsString({ each: true })
  attendees?: string[];
}
